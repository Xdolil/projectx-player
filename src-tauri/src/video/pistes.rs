// © 2026 Dolil — ProjectX Player (MIT)
//! Choisir l'audio, la qualité et les sous-titres intégrés.
use super::*;

#[derive(Serialize)]
pub struct Variante {
    pub(crate) index: usize,
    pub(crate) hauteur: Option<u32>,
    pub(crate) debit_kbps: u64,
}

/// Tout ce qu'on peut choisir dans le menu ⚙ du lecteur.
#[derive(Serialize)]
pub struct MenuPistes {
    pub(crate) pistes: Option<Pistes>,
    /// Flux HLS : les qualités et les langues proposées par le serveur.
    pub(crate) variantes: Vec<Variante>,
    pub(crate) variante_courante: Option<usize>,
    pub(crate) langues_hls: Vec<String>,
    /// Les choix en cours.
    pub(crate) audio: Option<usize>,
    pub(crate) hauteur: Option<u32>,
    pub(crate) sous_titre: Option<usize>,
}

#[tauri::command]
pub async fn pistes_video(etat: tauri::State<'_, EtatVideo>) -> Result<MenuPistes, String> {
    let lecteur = etat.lecteur()?;
    let source = etat.source().ok_or("Aucune vidéo")?;
    let variantes: Vec<Variante> = lecteur
        .variants()
        .iter()
        .enumerate()
        .map(|(index, v)| Variante { index, hauteur: v.resolution.map(|r| r.1), debit_kbps: v.bandwidth / 1000 })
        .collect();
    let est_hls = !variantes.is_empty() || source.url.to_lowercase().contains(".m3u8");
    let options = etat.transcode().map(|t| t.options).unwrap_or_default();
    Ok(MenuPistes {
        // Pour un flux HLS, ffprobe ne sert à rien : alhazen connaît déjà les pistes.
        pistes: if est_hls { None } else { etat.pistes_de(&source).await },
        variante_courante: if variantes.is_empty() { None } else { lecteur.current_variant() },
        variantes,
        langues_hls: lecteur
            .audio_renditions()
            .iter()
            .map(|r| r.language.clone().map_or_else(|| r.name.clone(), |l| format!("{} ({l})", r.name)))
            .collect(),
        audio: options.audio,
        hauteur: options.hauteur,
        sous_titre: options.sous_titre.map(|(i, _)| i),
    })
}

/// Change de piste audio / qualité / sous-titres intégrés, sans perdre la position.
#[tauri::command]
pub async fn choisir_pistes(
    audio: Option<usize>,
    hauteur: Option<u32>,
    sous_titre: Option<usize>,
    etat: tauri::State<'_, EtatVideo>,
) -> Result<(), String> {
    let source = etat.source().ok_or("Aucune vidéo")?;
    let position = etat.position();
    let generation = etat.generation.fetch_add(1, Ordering::SeqCst) + 1;
    let force = etat.reglages.lock().unwrap().transcodage == "toujours";
    let ancien = etat.mettre_en_attente();
    let resultat = changer_pistes(&etat, source, position, generation, force, audio, hauteur, sous_titre).await;
    if resultat.is_err()
        && let Some(a) = ancien
    {
        a.play(); // le changement a échoué : l'ancienne vidéo reprend, avec son son
    }
    resultat
}

#[allow(clippy::too_many_arguments)]
pub(crate) async fn changer_pistes(
    etat: &EtatVideo,
    source: SourcePreparee,
    position: f64,
    generation: u64,
    force: bool,
    audio: Option<usize>,
    hauteur: Option<u32>,
    sous_titre: Option<usize>,
) -> Result<(), String> {

    // Rien de spécial demandé : retour à la lecture directe (la plus légère).
    let lecture = if audio.unwrap_or(0) == 0 && hauteur.is_none() && sous_titre.is_none() && !force && source.entetes.is_empty() {
        let preparee = source::preparer(&source.url).await;
        let s = preparee.source.clone().ok_or("Source illisible")?;
        let lecteur = ouvrir_lecteur(s, etat.taille_images()).await?;
        lecteur.seek(Duration::from_secs_f64(position));
        Lecture::nouvelle(lecteur, &preparee, None, &etat.reglages)
    } else {
        if !transcodage::ffmpeg_disponible().await {
            return Err("Il faut ffmpeg pour changer de piste ou de qualité.".into());
        }
        let duree = etat.pistes_de(&source).await.and_then(|p| p.duree);
        let vtt = std::env::temp_dir().join(format!("projectx-sous-titres-{generation}.vtt"));
        let options = Options { hauteur, audio, sous_titre: sous_titre.map(|i| (i, vtt)), entetes: Vec::new() };
        ouvrir_via_ffmpeg(&source, position, duree, options, etat).await?
    };
    etat.installer(generation, lecture);
    Ok(())
}

/// Flux HLS : choisir une qualité (None = automatique selon la connexion).
#[tauri::command]
pub fn choisir_variante(index: Option<usize>, etat: tauri::State<'_, EtatVideo>) -> Result<(), String> {
    etat.lecteur()?.set_variant(index.map_or(Variant::Auto, Variant::Index));
    Ok(())
}

/// Flux HLS : choisir une langue.
#[tauri::command]
pub fn choisir_langue_hls(index: usize, etat: tauri::State<'_, EtatVideo>) -> Result<(), String> {
    etat.lecteur()?.set_audio_rendition(index);
    Ok(())
}

/// Le texte WebVTT des sous-titres intégrés déjà extraits (il grandit pendant la lecture).
#[tauri::command]
pub fn sous_titres_integres(etat: tauri::State<'_, EtatVideo>) -> Option<String> {
    let (_, fichier) = etat.transcode()?.options.sous_titre?;
    std::fs::read(fichier).ok().map(|o| String::from_utf8_lossy(&o).into_owned())
}
