// © 2026 Dolil — ProjectX Player (MIT)
//! Ouvrir une vidéo : directement avec alhazen, ou à travers ffmpeg.
use super::*;

/// Ouvre une source avec alhazen (sur un fil à part : ça lit le début du fichier).
pub(crate) async fn ouvrir_lecteur(source: Source, taille: (u32, u32)) -> Result<Player, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let config = PlayerConfig {
            autoplay: true,
            max_output_size: Some(taille),
            // Des réserves plus grandes : la lecture encaisse les à-coups du réseau.
            packet_queue_len: 512,
            frame_queue_len: 8,
            ..Default::default()
        };
        Player::open(source, config).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Ouvre la vidéo via ffmpeg (remux ou transcodage), à partir de `debut` secondes.
pub(crate) async fn ouvrir_via_ffmpeg(
    source: &SourcePreparee,
    debut: f64,
    duree: Option<f64>,
    mut options: Options,
    etat: &EtatVideo,
) -> Result<Lecture, String> {
    options.entetes = source.entetes.clone();
    let url = transcodage::creer_url(&source.url, debut, options.clone());
    let ouverture = match Source::parse(&url) {
        Ok(s) => ouvrir_lecteur(s, etat.taille_images()).await,
        Err(e) => Err(e.to_string()),
    };
    match ouverture {
        Ok(lecteur) => Ok(Lecture::nouvelle(lecteur, source, Some(Transcode { decalage: debut, duree, options }), &etat.reglages)),
        Err(e) => {
            // On laisse une petite seconde à ffmpeg pour écrire son message d'erreur.
            tokio::time::sleep(Duration::from_millis(400)).await;
            Err(transcodage::erreur_ffmpeg(&url).map_or(e, |message| format!("ffmpeg : {message}")))
        }
    }
}

/// Ouvre une vidéo : URL du guichet torrent, URL HTTP/HLS (IPTV), ou fichier.
#[tauri::command]
pub async fn ouvrir_video(
    source: String,
    largeur: u32,
    hauteur: u32,
    volume: Option<f32>,
    muet: Option<bool>,
    etat: tauri::State<'_, EtatVideo>,
) -> Result<(), String> {
    etat.lecture.lock().unwrap().take(); // on arrête l'ancienne vidéo
    {
        let mut son = etat.son.lock().unwrap();
        *son = (volume.unwrap_or(son.0).clamp(0.0, 1.0), muet.unwrap_or(son.1));
    }
    let generation = etat.generation.fetch_add(1, Ordering::SeqCst) + 1;
    *etat.taille_zone.lock().unwrap() = (largeur, hauteur);
    let reglages = etat.reglages.lock().unwrap().clone();
    let preparee = source::preparer(&source).await;
    let mut erreurs = Vec::new();

    // 1) Lecture directe (sauf si le transcodage est forcé ou impossible).
    if reglages.transcodage != "toujours"
        && preparee.direct_possible
        && let Some(s) = preparee.source.clone()
    {
        match ouvrir_lecteur(s, etat.taille_images()).await {
            Ok(lecteur) => {
                etat.installer(generation, Lecture::nouvelle(lecteur, &preparee, None, &etat.reglages));
                return Ok(());
            }
            Err(e) => erreurs.push(e),
        }
    }
    if etat.generation.load(Ordering::SeqCst) != generation {
        return Ok(()); // on a demandé autre chose entre-temps
    }

    // 2) et 3) Plan B : ffmpeg, d'abord en remux (léger), puis en transcodage.
    if !transcodage::ffmpeg_disponible().await {
        let raison = erreurs.pop().map_or(String::new(), |e| format!(" ({e})"));
        return Err(format!("Lecture impossible sans ffmpeg{raison}. Réglages → Vidéo → « Installer ffmpeg »."));
    }
    let duree = etat.pistes_de(&preparee).await.and_then(|p| p.duree);
    // « Jamais » interdit seulement de RECOMPRESSER : le remux (copie sans perte) reste
    // permis, sinon les chaînes IPTV à en-têtes et les flux DASH seraient illisibles.
    let essais = match reglages.transcodage.as_str() {
        "toujours" => vec![Some(reglages.hauteur_transcodage)],
        "jamais" => vec![None],
        _ => vec![None, Some(reglages.hauteur_transcodage)],
    };
    for hauteur in essais {
        let options = Options { hauteur, ..Default::default() };
        match ouvrir_via_ffmpeg(&preparee, 0.0, duree, options, &etat).await {
            Ok(lecture) => {
                etat.installer(generation, lecture);
                return Ok(());
            }
            Err(e) => erreurs.push(e),
        }
    }
    Err(format!("Lecture impossible : {}", erreurs.last().cloned().unwrap_or_default()))
}

/// Le port du serveur local qui envoie les images à l'interface (voir serveur.rs).
#[tauri::command]
pub fn port_images() -> u16 {
    crate::serveur::port()
}
