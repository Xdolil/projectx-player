// © 2026 Dolil — ProjectX Player (MIT)
//! La boîte du lecteur : la lecture en cours, le son, la taille des images.
use super::*;

/// En automatique, on n'envoie pas d'images plus hautes que ça : au-delà, la
/// compression coûte cher pour une différence invisible à l'œil.
pub(crate) const HAUTEUR_AUTO_MAX: u32 = 1440;

/// Infos gardées quand la vidéo passe par ffmpeg.
#[derive(Clone)]
pub(crate) struct Transcode {
    pub(crate) decalage: f64,      // où ffmpeg a commencé (en secondes)
    pub(crate) duree: Option<f64>, // durée totale (ffprobe) ; None = direct (chaîne en live)
    pub(crate) options: Options,
}

pub(crate) struct Lecture {
    pub(crate) lecteur: Arc<Player>,
    /// La vidéo d'origine (adresse finale), même quand ffmpeg s'intercale.
    pub(crate) source: String,
    pub(crate) entetes: Vec<(String, String)>,
    pub(crate) transcode: Option<Transcode>,
    /// Prépare les images pour l'interface (s'arrête quand la lecture est jetée).
    pub(crate) images: Preparateur,
}

impl Lecture {
    pub(crate) fn nouvelle(lecteur: Player, source: &SourcePreparee, transcode: Option<Transcode>, reglages: &Arc<Mutex<Reglages>>) -> Self {
        let lecteur = Arc::new(lecteur);
        Lecture {
            images: Preparateur::demarrer(lecteur.clone(), reglages.clone()),
            lecteur,
            source: source.url.clone(),
            entetes: source.entetes.clone(),
            transcode,
        }
    }
}

/// La boîte qui garde le lecteur en cours (ou rien) et les réglages.
pub struct EtatVideo {
    pub(crate) lecture: Mutex<Option<Lecture>>,
    pub(crate) reglages: Arc<Mutex<Reglages>>,
    /// Taille de la zone d'affichage (pixels physiques), envoyée par l'interface.
    pub(crate) taille_zone: Mutex<(u32, u32)>,
    /// Les pistes de la vidéo en cours (ffprobe), gardées pour ne pas relire.
    pub(crate) pistes: Mutex<Option<(String, Pistes)>>,
    /// Augmente à chaque ouverture/fermeture : une ouverture lente qui se
    /// termine après qu'on a demandé autre chose est jetée.
    pub(crate) generation: AtomicU64,
    /// Volume (0 à 1) et muet, gardés d'une vidéo à l'autre.
    pub(crate) son: Mutex<(f32, bool)>,
}

impl Default for EtatVideo {
    fn default() -> Self {
        EtatVideo {
            lecture: Mutex::default(),
            reglages: Arc::default(),
            taille_zone: Mutex::default(),
            pistes: Mutex::default(),
            generation: AtomicU64::default(),
            son: Mutex::new((1.0, false)),
        }
    }
}

impl EtatVideo {
    pub(crate) fn avec_lecture<R>(&self, f: impl FnOnce(&Lecture) -> R) -> Result<R, String> {
        self.lecture.lock().unwrap().as_ref().map(f).ok_or_else(|| "Aucune vidéo n'est ouverte".to_string())
    }

    pub(crate) fn lecteur(&self) -> Result<Arc<Player>, String> {
        self.avec_lecture(|l| l.lecteur.clone())
    }

    pub(crate) fn transcode(&self) -> Option<Transcode> {
        self.avec_lecture(|l| l.transcode.clone()).ok().flatten()
    }

    /// La source d'origine (adresse + en-têtes), pour relancer ffmpeg.
    pub(crate) fn source(&self) -> Option<SourcePreparee> {
        self.avec_lecture(|l| SourcePreparee { url: l.source.clone(), source: None, entetes: l.entetes.clone(), direct_possible: false })
            .ok()
    }

    /// La position réelle dans le film (en tenant compte du départ de ffmpeg).
    pub(crate) fn position(&self) -> f64 {
        let decalage = self.transcode().map_or(0.0, |t| t.decalage);
        decalage + self.lecteur().map(|l| l.position().as_secs_f64()).unwrap_or(0.0)
    }

    /// La taille des images à demander à alhazen : la zone, limitée par le réglage.
    pub(crate) fn taille_images(&self) -> (u32, u32) {
        let (mut largeur, mut hauteur) = *self.taille_zone.lock().unwrap();
        if largeur == 0 || hauteur == 0 {
            (largeur, hauteur) = (1920, 1080);
        }
        let r = self.reglages.lock().unwrap();
        let max = match (r.hauteur_max, r.compression) {
            (0, true) => HAUTEUR_AUTO_MAX,
            (0, false) => u32::MAX,
            (h, _) => h,
        };
        if hauteur > max {
            largeur = largeur * max / hauteur;
            hauteur = max;
        }
        (largeur.max(320), hauteur.max(180))
    }

    /// Range la nouvelle lecture (et la montre à l'interface), sauf si on a demandé
    /// autre chose entre-temps. Le volume et le mode muet sont conservés.
    pub(crate) fn installer(&self, generation: u64, lecture: Lecture) {
        if self.generation.load(Ordering::SeqCst) == generation {
            let (volume, muet) = *self.son.lock().unwrap();
            lecture.lecteur.set_volume(volume);
            lecture.lecteur.set_muted(muet);
            lecture.images.publier();
            *self.lecture.lock().unwrap() = Some(lecture);
        }
    }

    /// Pendant un changement de piste / de position via ffmpeg, l'ancienne vidéo se tait
    /// (sinon deux sons en même temps) ; elle reprend si le changement échoue.
    pub(crate) fn mettre_en_attente(&self) -> Option<Arc<Player>> {
        let ancien = self.lecteur().ok()?;
        ancien.pause();
        Some(ancien)
    }

    pub(crate) async fn pistes_de(&self, source: &SourcePreparee) -> Option<Pistes> {
        if let Some((s, p)) = self.pistes.lock().unwrap().as_ref()
            && *s == source.url
        {
            return Some(p.clone());
        }
        let pistes = transcodage::analyser_pistes(&source.url, &source.entetes).await?;
        *self.pistes.lock().unwrap() = Some((source.url.clone(), pistes.clone()));
        Some(pistes)
    }
}
