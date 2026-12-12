// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  stockage.rs : le « Garde-place » — l'app ne remplit jamais ton disque.
//
//  Comme un gardien de parking : il garde toujours au moins 10 Go libres.
//   - le cache de streaming rétrécit tout seul si le disque se remplit ;
//   - la bibliothèque automatique ne lance pas un film qui ne rentre pas ;
//   - les Réglages montrent qui prend quoi (cache, ma liste, disque libre).
//  L'espace libre est demandé directement à Windows (GetDiskFreeSpaceExW),
//  sans aucune bibliothèque en plus.
// =====================================================================
use std::path::{Path, PathBuf};
use std::sync::OnceLock;

use serde::Serialize;

use crate::torrent::EtatTorrent;

/// La place qu'on laisse TOUJOURS libre sur le disque.
pub const MARGE: u64 = 10 * 1024 * 1024 * 1024;

/// Les dossiers de l'app (notés au démarrage) : le cache et la bibliothèque.
static DOSSIERS: OnceLock<(PathBuf, PathBuf)> = OnceLock::new();

pub fn retenir(cache: PathBuf, bibliotheque: PathBuf) {
    let _ = DOSSIERS.set((cache, bibliotheque));
}

#[cfg(windows)]
#[link(name = "kernel32")]
unsafe extern "system" {
    fn GetDiskFreeSpaceExW(dossier: *const u16, libre_pour_moi: *mut u64, total: *mut u64, libre_total: *mut u64) -> i32;
}

/// (place libre, taille totale) du disque qui contient `chemin`.
#[cfg(windows)]
pub fn espace_disque(chemin: &Path) -> Option<(u64, u64)> {
    use std::os::windows::ffi::OsStrExt;
    let mut dossier = chemin;
    while !dossier.exists() {
        dossier = dossier.parent()?; // le dossier n'existe pas encore : on demande pour son parent
    }
    let large: Vec<u16> = dossier.as_os_str().encode_wide().chain(Some(0)).collect();
    let (mut libre, mut total, mut libre_total) = (0u64, 0u64, 0u64);
    // SAFETY : chaîne terminée par 0, et trois adresses de u64 valides.
    let ok = unsafe { GetDiskFreeSpaceExW(large.as_ptr(), &mut libre, &mut total, &mut libre_total) };
    (ok != 0).then_some((libre, total))
}

#[cfg(not(windows))]
pub fn espace_disque(_chemin: &Path) -> Option<(u64, u64)> {
    None
}

/// Le dossier du cache de streaming (vide si l'app n'est pas encore lancée).
pub fn dossier_cache() -> PathBuf {
    DOSSIERS.get().map(|d| d.0.clone()).unwrap_or_default()
}

/// Combien d'octets il faut libérer pour retrouver la marge (0 si tout va bien).
pub fn manque_de_place() -> u64 {
    let Some((cache, _)) = DOSSIERS.get() else { return 0 };
    espace_disque(cache).map_or(0, |(libre, _)| MARGE.saturating_sub(libre))
}

/// Un fichier de `taille` octets rentre-t-il sans entamer la marge ?
pub fn assez_de_place(dossier: &Path, taille: u64) -> bool {
    espace_disque(dossier).is_none_or(|(libre, _)| libre >= taille.saturating_add(MARGE))
}

/// Taille d'un dossier (tous ses fichiers, sous-dossiers compris).
fn taille_dossier(dossier: &Path) -> u64 {
    std::fs::read_dir(dossier).map_or(0, |entrees| {
        entrees
            .flatten()
            .map(|e| match e.metadata() {
                Ok(m) if m.is_dir() => taille_dossier(&e.path()),
                Ok(m) => m.len(),
                Err(_) => 0,
            })
            .sum()
    })
}

#[derive(Serialize)]
pub struct InfosStockage {
    libre: u64,
    total: u64,
    /// Le cache de streaming (supprimé petit à petit).
    cache: u64,
    /// Ma liste automatique + les torrents épinglés 📌 (gardés).
    bibliotheque: u64,
    marge: u64,
}

#[tauri::command]
pub fn infos_stockage(etat: tauri::State<'_, EtatTorrent>) -> InfosStockage {
    let (dossier_cache, dossier_biblio) = DOSSIERS.get().cloned().unwrap_or_default();
    let (libre, total) = espace_disque(&dossier_cache).unwrap_or((0, 0));
    let (cache, gardes) = etat.session.with_torrents(|torrents| {
        torrents.fold((0, 0), |(c, g), (_, h)| {
            let octets = h.stats().progress_bytes;
            if etat.est_garde(h) { (c, g + octets) } else { (c + octets, g) }
        })
    });
    InfosStockage { libre, total, cache, bibliotheque: gardes + taille_dossier(&dossier_biblio), marge: MARGE }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn windows_donne_la_place_libre() {
        let (libre, total) = espace_disque(&std::env::temp_dir().join("existe/pas/encore")).unwrap();
        println!("libre : {} Go sur {} Go", libre >> 30, total >> 30);
        assert!(total > 0 && libre <= total);
        assert!(assez_de_place(&std::env::temp_dir(), 0) == (libre >= MARGE));
    }
}
