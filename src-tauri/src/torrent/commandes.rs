// © 2026 Dolil — ProjectX Player (MIT)
//! Les commandes appelées par l'interface : démarrer, lister, supprimer, garder.
use super::*;

/// Lit un magnet, un info hash, un lien .torrent ou le chemin d'un fichier .torrent.
#[tauri::command]
pub async fn demarrer_torrent(
    source: String,
    canal: Channel<Progression>,
    etat: tauri::State<'_, EtatTorrent>,
) -> Result<Demarrage, String> {
    let ajout = analyser_source(&source)?;
    ajouter_et_preparer(&etat.session, ajout, None, &canal, None).await
}

/// Lit un fichier .torrent choisi avec le bouton "Ouvrir" (React envoie son contenu).
#[tauri::command]
pub async fn ouvrir_torrent_octets(
    octets: Vec<u8>,
    canal: Channel<Progression>,
    etat: tauri::State<'_, EtatTorrent>,
) -> Result<Demarrage, String> {
    if octets.first() != Some(&b'd') {
        return Err("Ce fichier n'est pas un .torrent valide".into());
    }
    ajouter_et_preparer(&etat.session, AddTorrent::from_bytes(octets), None, &canal, None).await
}

/// Une ligne de la bibliothèque (ce que React reçoit).
#[derive(Serialize)]
pub struct TorrentInfo {
    pub(crate) id: usize,
    pub(crate) nom: String,
    pub(crate) progression: f64,
    pub(crate) taille_octets: u64,
    pub(crate) vitesse_mbps: f64,
    pub(crate) pairs: usize,
    pub(crate) termine: bool,
    pub(crate) erreur: Option<String>,
    pub(crate) url: Option<String>,
    /// true = l'utilisateur le garde ; false = cache de streaming (supprimé après lecture)
    pub(crate) garde: bool,
}

/// Liste tous les torrents de l'usine (en cours et terminés).
#[tauri::command]
pub fn liste_torrents(etat: tauri::State<'_, EtatTorrent>) -> Vec<TorrentInfo> {
    etat.session.with_torrents(|torrents| {
        torrents
            .map(|(id, handle)| {
                let stats = handle.stats();
                let progression = if stats.total_bytes == 0 {
                    0.0
                } else {
                    stats.progress_bytes as f64 * 100.0 / stats.total_bytes as f64
                };
                let (pairs, vitesse_mbps) = nombre_pairs(handle);
                TorrentInfo {
                    id,
                    nom: handle.name().unwrap_or_else(|| format!("Torrent {id}")),
                    progression,
                    taille_octets: stats.total_bytes,
                    vitesse_mbps,
                    pairs,
                    termine: stats.finished,
                    erreur: stats.error.clone(),
                    url: trouver_fichier_video(handle).ok().map(|i| url_guichet(id, i)),
                    garde: etat.est_garde(handle),
                }
            })
            .collect()
    })
}

/// Retire un torrent de la bibliothèque (et supprime ses fichiers si demandé).
#[tauri::command]
pub async fn supprimer_torrent(
    id: usize,
    supprimer_fichiers: bool,
    etat: tauri::State<'_, EtatTorrent>,
) -> Result<(), String> {
    etat.session
        .delete(TorrentIdOrHash::Id(id), supprimer_fichiers)
        .await
        .map_err(|e| e.to_string())
}

/// Garder (ou ne plus garder) un torrent sur le disque.
#[tauri::command]
pub fn garder_torrent(id: usize, garder: bool, etat: tauri::State<'_, EtatTorrent>) -> Result<(), String> {
    let handle = etat.session.get(TorrentIdOrHash::Id(id)).ok_or("Torrent introuvable")?;
    let hash = handle.info_hash().as_string();
    {
        let mut gardes = etat.gardes.lock().unwrap();
        if garder {
            gardes.insert(hash);
        } else {
            gardes.remove(&hash);
        }
    }
    etat.sauvegarder();
    Ok(())
}
