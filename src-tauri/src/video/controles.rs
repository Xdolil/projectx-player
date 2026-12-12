// © 2026 Dolil — ProjectX Player (MIT)
//! Les boutons du lecteur : infos, pause, position, volume, fermer, réglages.
use super::*;

/// Ce que l'interface affiche dans la barre de contrôle.
#[derive(Serialize)]
pub struct InfosVideo {
    pub(crate) position: f64,
    pub(crate) duree: Option<f64>,
    pub(crate) etat: String,
    pub(crate) erreur: Option<String>,
    pub(crate) volume: f32,
    pub(crate) muet: bool,
    pub(crate) decodeur: String,
    pub(crate) transcode: bool,
    /// Chaîne en direct (pas de durée, pas d'avance rapide).
    pub(crate) en_direct: bool,
    /// Le moment où commencent les sous-titres intégrés extraits (pour les caler).
    pub(crate) decalage: f64,
}

#[tauri::command]
pub fn infos_video(etat: tauri::State<'_, EtatVideo>) -> Result<InfosVideo, String> {
    let lecteur = etat.lecteur()?;
    let transcode = etat.transcode();
    let (etat_texte, erreur) = match lecteur.state() {
        PlayerState::Loading => ("chargement", None),
        PlayerState::Buffering => ("mise en mémoire", None),
        PlayerState::Playing => ("lecture", None),
        PlayerState::Paused => ("pause", None),
        PlayerState::Ended => ("fin", None),
        PlayerState::Error(e) => ("erreur", Some(e.to_string())),
    };
    let decalage = transcode.as_ref().map_or(0.0, |t| t.decalage);
    let duree = match &transcode {
        Some(t) => t.duree,
        None => lecteur.duration().map(|d| d.as_secs_f64()),
    };
    let backend = lecteur.stats().video_backend.map(|b| b.to_string()).unwrap_or_else(|| "?".into());
    Ok(InfosVideo {
        position: decalage + lecteur.position().as_secs_f64(),
        en_direct: duree.is_none() && (transcode.is_some() || !lecteur.is_seekable()),
        duree,
        etat: etat_texte.to_string(),
        erreur,
        volume: lecteur.volume(),
        muet: lecteur.is_muted(),
        decodeur: match &transcode {
            Some(Transcode { options: Options { hauteur: Some(h), .. }, .. }) => format!("ffmpeg → H.264 {h}p · {backend}"),
            Some(_) => format!("ffmpeg remux · {backend}"),
            None => backend,
        },
        transcode: transcode.is_some(),
        decalage,
    })
}

#[tauri::command]
pub fn lecture_pause(etat: tauri::State<'_, EtatVideo>) -> Result<(), String> {
    let lecteur = etat.lecteur()?;
    match lecteur.state() {
        PlayerState::Playing | PlayerState::Buffering => lecteur.pause(),
        _ => lecteur.play(),
    }
    Ok(())
}

#[tauri::command]
pub async fn aller_a(secondes: f64, etat: tauri::State<'_, EtatVideo>) -> Result<(), String> {
    let secondes = secondes.max(0.0);
    match (etat.transcode(), etat.source()) {
        // Direct (live) : on ne peut pas se déplacer.
        (Some(Transcode { duree: None, .. }), _) => {}
        // Transcodage : on relance ffmpeg à la nouvelle position, avec les mêmes options.
        (Some(t), Some(source)) => {
            let generation = etat.generation.fetch_add(1, Ordering::SeqCst) + 1;
            let mut options = t.options.clone();
            if let Some((index, _)) = options.sous_titre {
                options.sous_titre = Some((index, std::env::temp_dir().join(format!("projectx-sous-titres-{generation}.vtt"))));
            }
            let ancien = etat.mettre_en_attente();
            match ouvrir_via_ffmpeg(&source, secondes, t.duree, options, &etat).await {
                Ok(lecture) => etat.installer(generation, lecture),
                Err(e) => {
                    if let Some(a) = ancien {
                        a.play();
                    }
                    return Err(e);
                }
            }
        }
        // Lecture normale : alhazen sait sauter tout seul.
        _ => etat.lecteur()?.seek(Duration::from_secs_f64(secondes)),
    }
    Ok(())
}

#[tauri::command]
pub fn regler_volume(volume: f32, etat: tauri::State<'_, EtatVideo>) -> Result<(), String> {
    let volume = volume.clamp(0.0, 1.0);
    *etat.son.lock().unwrap() = (volume, false);
    let lecteur = etat.lecteur()?;
    lecteur.set_volume(volume);
    lecteur.set_muted(false);
    Ok(())
}

#[tauri::command]
pub fn basculer_muet(etat: tauri::State<'_, EtatVideo>) -> Result<bool, String> {
    let lecteur = etat.lecteur()?;
    let muet = !lecteur.is_muted();
    lecteur.set_muted(muet);
    etat.son.lock().unwrap().1 = muet;
    Ok(muet)
}

/// L'interface prévient quand la zone vidéo change de taille (plein écran, etc.).
#[tauri::command]
pub fn taille_affichage(largeur: u32, hauteur: u32, etat: tauri::State<'_, EtatVideo>) {
    *etat.taille_zone.lock().unwrap() = (largeur, hauteur);
    if let Ok(lecteur) = etat.lecteur() {
        lecteur.set_max_output_size(Some(etat.taille_images()));
    }
}

#[tauri::command]
pub fn fermer_video(etat: tauri::State<'_, EtatVideo>) {
    etat.generation.fetch_add(1, Ordering::SeqCst);
    etat.lecture.lock().unwrap().take();
    crate::images::retirer();
}

#[tauri::command]
pub fn appliquer_reglages(reglages: Reglages, etat: tauri::State<'_, EtatVideo>) {
    *etat.reglages.lock().unwrap() = reglages;
    if let Ok(lecteur) = etat.lecteur() {
        lecteur.set_max_output_size(Some(etat.taille_images()));
    }
}

#[tauri::command]
pub async fn ffmpeg_present() -> bool {
    transcodage::ffmpeg_disponible().await
}
