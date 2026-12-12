// © 2026 Dolil — ProjectX Player (MIT)
//! Lire un film d'Internet Archive (torrent si possible, sinon vidéo directe).
use super::*;

#[derive(Deserialize)]
pub(crate) struct FichierArchive {
    pub(crate) name: String,
    #[serde(default)]
    pub(crate) format: String,
    #[serde(default)]
    pub(crate) size: Option<String>,
}

#[derive(Deserialize)]
pub(crate) struct MetadonneesArchive {
    #[serde(default)]
    pub(crate) files: Vec<FichierArchive>,
}

/// Choisit le meilleur fichier vidéo d'un film d'archive.org :
/// le plus gros MP4/MKV, en évitant les versions basse qualité "512Kb".
pub(crate) fn choisir_video(fichiers: &[FichierArchive]) -> Option<&FichierArchive> {
    let taille = |f: &FichierArchive| f.size.as_deref().and_then(|s| s.parse::<u64>().ok()).unwrap_or(0);
    let est_lisible = |f: &&FichierArchive| {
        let nom = f.name.to_lowercase();
        [".mp4", ".m4v", ".mkv", ".webm", ".mov"].iter().any(|ext| nom.ends_with(ext))
    };
    let bonne_qualite = fichiers
        .iter()
        .filter(est_lisible)
        .filter(|f| !f.format.contains("512Kb") && !f.name.contains("512kb"))
        .max_by_key(|f| taille(f));
    bonne_qualite.or_else(|| fichiers.iter().filter(est_lisible).max_by_key(|f| taille(f)))
}

/// Échappe un nom de fichier pour l'utiliser dans une expression régulière.
pub(crate) fn echapper_regex(texte: &str) -> String {
    texte
        .chars()
        .map(|c| {
            if "\\.+*?()|[]{}^$#&-~ ".contains(c) {
                format!("\\{c}")
            } else {
                c.to_string()
            }
        })
        .collect()
}

/// Ce que React reçoit pour lancer la lecture.
#[derive(Serialize)]
pub struct Lecture {
    pub url: String,
    pub mode: String, // "torrent" ou "http"
}

#[tauri::command]
pub async fn lire_film(
    identifiant: String,
    canal: Channel<Progression>,
    etat: tauri::State<'_, EtatTorrent>,
) -> Result<Lecture, String> {
    lire_film_archive(&identifiant, &etat.session, &canal).await
}

/// Lecture hybride d'un film d'archive.org (aussi utilisée par l'addon Stremio intégré).
pub async fn lire_film_archive(
    identifiant: &str,
    session: &Arc<Session>,
    canal: &Channel<Progression>,
) -> Result<Lecture, String> {
    // a) La liste des fichiers du film
    let meta: MetadonneesArchive = client()
        .get(format!("{ARCHIVE}/metadata/{identifiant}"))
        .send()
        .await
        .map_err(|e| format!("Archive.org ne répond pas : {e}"))?
        .json()
        .await
        .map_err(|e| format!("Fiche du film illisible : {e}"))?;

    let video = choisir_video(&meta.files).ok_or("Ce film n'a pas de fichier vidéo lisible")?;

    // b) L'adresse HTTP directe (plan B), avec les caractères spéciaux encodés.
    let mut url_directe = Url::parse(&format!("{ARCHIVE}/download/")).unwrap();
    {
        let mut chemin = url_directe.path_segments_mut().unwrap();
        chemin.pop_if_empty().push(identifiant);
        for morceau in video.name.split('/') {
            chemin.push(morceau);
        }
    }
    let plan_b = Lecture { url: url_directe.to_string(), mode: "http".into() };

    // c) Plan A : le torrent, en ne téléchargeant QUE le fichier vidéo choisi.
    let Some(fichier_torrent) = meta.files.iter().find(|f| f.format == "Archive BitTorrent") else {
        return Ok(plan_b);
    };
    let url_torrent = format!("{ARCHIVE}/download/{identifiant}/{}", fichier_torrent.name);
    let options = AddTorrentOptions {
        overwrite: true,
        only_files_regex: Some(format!("{}$", echapper_regex(&video.name))),
        ..Default::default()
    };
    let Ok(Ok(reponse)) = tokio::time::timeout(
        Duration::from_secs(20),
        session.add_torrent(AddTorrent::from_url(url_torrent), Some(options)),
    )
    .await
    else {
        return Ok(plan_b);
    };
    let Some(handle) = reponse.into_handle() else { return Ok(plan_b) };

    // Le numéro du fichier vidéo à l'intérieur du torrent.
    let nom_video = video.name.rsplit('/').next().unwrap_or(&video.name).to_string();
    let index = handle
        .with_metadata(|m| {
            m.file_infos
                .iter()
                .position(|f| f.relative_filename.file_name().is_some_and(|n| n.to_string_lossy() == nom_video))
        })
        .ok()
        .flatten();
    let Some(index) = index else { return Ok(plan_b) };

    // d) On laisse quelques secondes au torrent pour recevoir ses premiers octets…
    let debut = Instant::now();
    while handle.stats().progress_bytes == 0 {
        if debut.elapsed() > ATTENTE_TORRENT {
            // Pas de pairs : lecture directe (le torrent continue en arrière-plan).
            return Ok(plan_b);
        }
        tokio::time::sleep(Duration::from_millis(500)).await;
    }
    // …puis on précharge le début et la fin. Si les pairs sont trop lents, plan B.
    match precharger(&handle, index, canal, ATTENTE_TORRENT).await {
        Ok(()) => Ok(Lecture { url: url_guichet(handle.id(), index), mode: "torrent".into() }),
        Err(_) => Ok(plan_b),
    }
}
