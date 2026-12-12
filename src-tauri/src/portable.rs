// © 2026 Dolil — ProjectX Player (MIT)
//! Mode portable : un fichier `portable.txt` posé à côté du .exe suffit.
//! Toutes les données de l'app (cache, bibliothèque, réglages, webview) restent
//! alors dans `./donnees`, pratique pour lancer ProjectX Player depuis une clé USB.
//! Sans ce fichier, l'app utilise les dossiers Windows habituels (%APPDATA%).

use std::path::PathBuf;

/// Vrai quand `portable.txt` se trouve à côté de l'exécutable.
pub fn actif() -> bool {
    dossier_exe()
        .map(|dossier| dossier.join("portable.txt").exists())
        .unwrap_or(false)
}

fn dossier_exe() -> Option<PathBuf> {
    std::env::current_exe()
        .ok()?
        .parent()
        .map(PathBuf::from)
}
