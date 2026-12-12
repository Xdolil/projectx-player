// © 2026 Dolil — ProjectX Player (MIT)
//! Choisir et préparer une source pour la bibliothèque.
use super::*;
use crate::scraper::{MetadonneesArchive, choisir_video, client};

/// Maintenant, en secondes depuis 1970.
pub(crate) fn maintenant() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_secs())
}

/// Retrouve un torrent de la session par son « info hash ».
pub(crate) fn trouver(session: &Session, hash: &str) -> Option<Arc<ManagedTorrent>> {
    session.with_torrents(|torrents| {
        for (_, h) in torrents {
            if h.info_hash().as_string() == hash {
                return Some(h.clone());
            }
        }
        None
    })
}

/// Le nombre de seeders écrit dans le nom de la source (« 👤 42 »), 0 si absent.
pub(crate) fn seeders(f: &Flux) -> u32 {
    let texte = format!("{} {}", f.nom, f.titre);
    let apres = texte.split('👤').nth(1).unwrap_or("").trim_start();
    apres.split(|c: char| !c.is_ascii_digit()).next().and_then(|n| n.parse().ok()).unwrap_or(0)
}

/// Le lien magnet d'une source torrent.
pub(crate) fn ajout_torrent(f: &Flux) -> Result<AddTorrent<'static>, String> {
    let hash = f.info_hash.as_deref().ok_or("Source sans info hash")?;
    Ok(AddTorrent::from_url(torrent::magnet_depuis_hash(hash, &f.titre, &f.trackers)))
}

/// Internet Archive : l'adresse directe du fichier vidéo, où le ranger, et sa taille.
pub(crate) async fn preparer_http(f: &Flux, dossier: &std::path::Path, id: &str) -> Result<(String, String, u64), String> {
    let archive = f.archive_id.as_deref().ok_or("Source sans identifiant")?;
    let meta: MetadonneesArchive = client()
        .get(format!("https://archive.org/metadata/{archive}"))
        .send()
        .await
        .map_err(|e| format!("Archive.org ne répond pas : {e}"))?
        .json()
        .await
        .map_err(|e| format!("Fiche illisible : {e}"))?;
    let video = choisir_video(&meta.files).ok_or("Pas de fichier vidéo")?;
    // L'adresse, avec les caractères spéciaux du nom encodés (espaces, accents…).
    let mut url = reqwest::Url::parse("https://archive.org/download/").map_err(|e| e.to_string())?;
    if let Ok(mut chemin) = url.path_segments_mut() {
        chemin.pop_if_empty().push(archive);
        for morceau in video.name.split('/') {
            chemin.push(morceau);
        }
    }
    let extension = video.name.rsplit('.').next().unwrap_or("mp4").to_lowercase();
    let fichier = dossier.join(format!("{id}.{extension}"));
    let taille = video.size.as_deref().and_then(|t| t.parse().ok()).unwrap_or(0);
    place_pour(dossier, taille)?;
    Ok((url.to_string(), fichier.to_string_lossy().into_owned(), taille))
}

/// Ajoute la source à librqbit, avec son propre débit maximum (le streaming,
/// lui, garde toute la vitesse). Renvoie (info hash, fichier vidéo).
pub(crate) async fn lancer(etat: &EtatTorrent, f: &Flux, limite_mo: u32) -> Result<(String, usize), String> {
    let ajout = ajout_torrent(f)?;
    let ratelimits = LimitsConfig { download_bps: NonZeroU32::new(limite_mo.saturating_mul(1024 * 1024)), upload_bps: None };
    let options = AddTorrentOptions { overwrite: true, ratelimits, ..Default::default() };
    let reponse = tokio::time::timeout(Duration::from_secs(180), etat.session.add_torrent(ajout, Some(options)))
        .await
        .map_err(|_| "Aucun pair n'a répondu en 3 minutes".to_string())?
        .map_err(|e| format!("librqbit : {e:#}"))?;
    let h = reponse.into_handle().ok_or("Le torrent n'a pas pu être ajouté")?;
    let index = match f.index_fichier {
        Some(i) => i,
        None => torrent::trouver_fichier_video(&h)?,
    };
    let taille = h.with_metadata(|m| m.file_infos.get(index).map(|f| f.len)).ok().flatten().unwrap_or(0);
    if let Err(e) = place_pour(&etat.session_dossier(), taille) {
        let _ = etat.session.delete(h.id().into(), true).await;
        return Err(e);
    }
    let _ = etat.session.update_only_files(&h, &HashSet::from([index])).await;
    if h.is_paused() {
        let _ = etat.session.unpause(&h).await;
    }
    // « Gardé » : le nettoyage du cache et la pause des inactifs n'y touchent pas.
    let hash = h.info_hash().as_string();
    etat.gardes.lock().unwrap().insert(hash.clone());
    etat.sauvegarder();
    Ok((hash, index))
}

/// Garde-place : le film doit rentrer en laissant 10 Go libres sur le disque.
pub(crate) fn place_pour(dossier: &std::path::Path, taille: u64) -> Result<(), String> {
    if crate::stockage::assez_de_place(dossier, taille) {
        return Ok(());
    }
    Err(format!("💽 Pas assez de place : ce film fait {:.1} Go (et 10 Go restent toujours libres)", taille as f64 / 1073741824.0))
}
