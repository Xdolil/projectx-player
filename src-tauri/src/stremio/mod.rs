// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  stremio/ : le système d'addons, compatible avec les addons Stremio
//
//  Un addon Stremio, c'est juste un petit site web qui répond en JSON :
//    {base}/manifest.json                 → "qui je suis, ce que je sais faire"
//    {base}/catalog/{type}/{id}.json      → une liste de films/séries (avec affiches)
//    {base}/meta/{type}/{id}.json         → la fiche détaillée (et les épisodes)
//    {base}/stream/{type}/{id}.json       → les sources pour regarder
//  Une source peut être une URL vidéo, un torrent (infoHash) ou un lien externe.
//
//  Addons installés par défaut (officiels et légaux) :
//    - Cinemeta : catalogues et fiches de tous les films et séries
//    - WatchHub : où regarder légalement (Netflix, Prime…)
//  + un addon intégré "Internet Archive" : le film gratuit, quand il existe.
// =====================================================================
use std::path::PathBuf;
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::ipc::Channel;

use crate::scraper::{self, Lecture, client};
use crate::torrent::{self, EtatTorrent, Progression, encoder_url};

pub mod addon;
pub(crate) use addon::*;
pub mod etat;
pub(crate) use etat::*;
pub mod catalogues;
pub(crate) use catalogues::*;
pub mod meta;
pub(crate) use meta::*;
pub mod flux;
pub(crate) use flux::*;
pub mod sous_titres;
pub(crate) use sous_titres::*;
#[cfg(test)]
mod tests;

const ADDONS_PAR_DEFAUT: [&str; 3] = [
    "https://v3-cinemeta.strem.io/manifest.json",
    "https://watchhub.strem.io/manifest.json",
    URL_OPENSUBTITLES,
];
/// L'addon officiel de sous-titres de Stremio.
const URL_OPENSUBTITLES: &str = "https://opensubtitles-v3.strem.io/manifest.json";
const ID_ARCHIVE: &str = "projectx.archive";
