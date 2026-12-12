// © 2026 Dolil — ProjectX Player (MIT)
//! Le cache de streaming : nettoyage, pause des inactifs, statistiques.
use super::*;

/// Le numéro de torrent caché dans une URL du guichet (…/torrents/<id>/stream/…).
pub(crate) fn id_dans_url(url: &str) -> Option<usize> {
    url.split("/torrents/").nth(1)?.split('/').next()?.parse().ok()
}

/// Nettoie le cache de streaming (jamais les torrents gardés, ni celui en lecture).
///  - `limite_octets` = None : on supprime tout le cache (fichiers compris) ;
///  - `limite_octets` = Some(n) : comme Stremio, on garde un cache "modéré" de n octets
///    au maximum, en supprimant d'abord les films regardés il y a le plus longtemps.
/// Renvoie le nombre d'octets libérés (environ).
#[tauri::command]
pub async fn nettoyer_cache(
    sauf_url: Option<String>,
    limite_octets: Option<u64>,
    etat: tauri::State<'_, EtatTorrent>,
) -> Result<u64, String> {
    let sauf = sauf_url.as_deref().and_then(id_dans_url);
    // (id, octets sur le disque, dernière utilisation, protégé ?)
    let mut candidats: Vec<(usize, u64, u64, bool)> = etat.session.with_torrents(|torrents| {
        torrents
            .filter(|(_, handle)| !etat.est_garde(handle))
            .map(|(id, handle)| (id, handle.stats().progress_bytes, etat.derniere_utilisation(handle), Some(id) == sauf))
            .collect()
    });
    candidats.sort_by_key(|c| c.2); // les plus anciens d'abord
    let mut total: u64 = candidats.iter().map(|c| c.1).sum();
    // Garde-place : si le disque passe sous 10 Go libres, le cache rétrécit d'autant.
    let manque = crate::stockage::manque_de_place();
    let limite_octets = limite_octets.map(|l| l.min(total.saturating_sub(manque)));
    let mut libere = 0;
    for (id, octets, _, protege) in candidats {
        if protege {
            continue;
        }
        if let Some(limite) = limite_octets
            && total <= limite
        {
            break;
        }
        if etat.session.delete(TorrentIdOrHash::Id(id), true).await.is_ok() {
            libere += octets;
            total = total.saturating_sub(octets);
        }
    }
    Ok(libere)
}

/// Met en pause les torrents du cache qu'on ne regarde pas : ils arrêtent de
/// télécharger (sinon librqbit téléchargerait tout le film en arrière-plan).
#[tauri::command]
pub async fn pause_inactifs(sauf_url: Option<String>, etat: tauri::State<'_, EtatTorrent>) -> Result<(), String> {
    let sauf = sauf_url.as_deref().and_then(id_dans_url);
    let handles: Vec<Arc<ManagedTorrent>> = etat.session.with_torrents(|torrents| {
        torrents
            .filter(|(id, h)| Some(*id) != sauf && !etat.est_garde(h) && !h.is_paused() && !h.stats().finished)
            .map(|(_, h)| h.clone())
            .collect()
    });
    for h in handles {
        let _ = etat.session.pause(&h).await;
    }
    Ok(())
}

/// Le lecteur va lire cette URL du guichet : on note la date et on relance le
/// torrent s'il était en pause.
#[tauri::command]
pub async fn marquer_lecture(url: String, etat: tauri::State<'_, EtatTorrent>) -> Result<(), String> {
    let Some(handle) = id_dans_url(&url).and_then(|id| etat.session.get(TorrentIdOrHash::Id(id))) else {
        return Ok(()); // pas un torrent (HTTP direct, fichier…)
    };
    etat.marquer(&handle);
    if handle.is_paused() {
        etat.session.unpause(&handle).await.map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Statistiques en direct pour le lecteur (vitesse, pairs, progression du fichier).
#[derive(Serialize)]
pub struct StatsTorrent {
    pub(crate) vitesse_mbps: f64,
    pub(crate) pairs: usize,
    pub(crate) progression: f64,
    pub(crate) termine: bool,
    /// Taille du fichier (octets) : avec la durée, on connaît le débit que le film demande.
    pub(crate) taille: u64,
}

#[tauri::command]
pub fn stats_torrent(url: String, etat: tauri::State<'_, EtatTorrent>) -> Option<StatsTorrent> {
    let id = id_dans_url(&url)?;
    let index: usize = url.rsplit('/').next()?.parse().ok()?;
    let handle = etat.session.get(TorrentIdOrHash::Id(id))?;
    let stats = handle.stats();
    let (pairs, vitesse_mbps) = nombre_pairs(&handle);
    let taille = handle.with_metadata(|m| m.file_infos.get(index).map(|f| f.len)).ok().flatten().unwrap_or(0);
    let recu = stats.file_progress.get(index).copied().unwrap_or(0);
    Some(StatsTorrent {
        vitesse_mbps,
        pairs,
        progression: if taille > 0 { recu as f64 * 100.0 / taille as f64 } else { 0.0 },
        termine: taille > 0 && recu >= taille,
        taille,
    })
}

/// Taille du tampon préchargé au démarrage, en Mo.
#[tauri::command]
pub fn regler_prechargement(mega_octets: u64) {
    TAILLE_TETE.store(mega_octets.clamp(2, 200) * 1024 * 1024, std::sync::atomic::Ordering::Relaxed);
}

/// Taille du cache de streaming (ce qui sera supprimé au prochain nettoyage).
#[tauri::command]
pub fn taille_cache(etat: tauri::State<'_, EtatTorrent>) -> u64 {
    etat.session.with_torrents(|torrents| {
        torrents.filter(|(_, h)| !etat.est_garde(h)).map(|(_, h)| h.stats().progress_bytes).sum()
    })
}
