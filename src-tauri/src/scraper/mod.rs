// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  scraper/ : la recherche de films
//
//  Source : Internet Archive (archive.org), des milliers de films du
//  domaine public, chacun avec son fichier .torrent. On utilise son API
//  officielle (du JSON) plutôt que de "gratter" le HTML : c'est plus
//  rapide, et ça ne casse pas quand le site change de design.
//
//  Lecture "hybride" : on essaie le torrent ; si aucun pair ne donne de
//  données assez vite, on lit directement le fichier sur les serveurs
//  d'archive.org (alhazen sait lire l'HTTP avec l'avance rapide).
// =====================================================================
use std::sync::Arc;
use std::time::{Duration, Instant};

use librqbit::{AddTorrent, AddTorrentOptions, Session};
use reqwest::Url;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::ipc::Channel;

use crate::torrent::{EtatTorrent, Progression, precharger, url_guichet};

pub mod recherche;
pub(crate) use recherche::*;
pub mod archive;
pub(crate) use archive::*;
#[cfg(test)]
mod tests;

const ARCHIVE: &str = "https://archive.org";

/// Temps laissé au torrent pour recevoir ses premiers octets avant de passer en HTTP direct.
const ATTENTE_TORRENT: Duration = Duration::from_secs(12);

/// Un client HTTP qui se présente poliment.
pub(crate) fn client() -> reqwest::Client {
    reqwest::Client::builder()
        .user_agent("ProjectXPlayer/0.1 (projet etudiant)")
        .timeout(Duration::from_secs(20))
        .build()
        .expect("client HTTP")
}
