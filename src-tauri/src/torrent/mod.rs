// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  torrent/ : l'usine à torrents (librqbit) + le guichet HTTP
//
//  Ce qu'on sait ouvrir : liens magnet, "info hash" seul, liens http(s)
//  vers un .torrent, et fichiers .torrent sur le disque.
//
//  Avant de donner l'adresse au lecteur, on PRÉCHARGE le début et la fin
//  du film (la fin contient souvent l'index des MKV/MP4). Sans ça, sur un
//  torrent lent, le lecteur abandonnerait avant d'avoir reçu les données.
// =====================================================================
use std::collections::HashSet;
use std::io::SeekFrom;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};

use librqbit::{
    AddTorrent, AddTorrentOptions, Api, DhtSessionConfig, ListenerOptions, ManagedTorrent,
    Session, SessionOptions, SessionPersistenceConfig, api::TorrentIdOrHash, http_api::HttpApi,
};
use librqbit_dualstack_sockets::{BindOpts, TcpListener};
use serde::Serialize;
use tauri::ipc::Channel;
use tokio::io::{AsyncReadExt, AsyncSeekExt};

pub mod etat;
pub(crate) use etat::*;
pub mod moteur;
pub(crate) use moteur::*;
pub mod preparer;
pub(crate) use preparer::*;
pub mod commandes;
pub(crate) use commandes::*;
pub mod cache;
pub(crate) use cache::*;
#[cfg(test)]
mod tests;

/// Le port du guichet (3030 en temps normal, un autre s'il est déjà pris).
static PORT_GUICHET: OnceLock<u16> = OnceLock::new();

/// Combien de temps on attend la liste des fichiers d'un magnet.
const ATTENTE_METADONNEES: Duration = Duration::from_secs(180);

/// Si le préchargement ne progresse plus pendant ce temps, on abandonne.
const ATTENTE_SANS_PROGRES: Duration = Duration::from_secs(120);

/// Taille préchargée au début du fichier (réglable : plus grand = démarrage un peu
/// plus lent mais lecture plus fluide sur une connexion faible).
static TAILLE_TETE: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(6 * 1024 * 1024);

const TAILLE_QUEUE: u64 = 2 * 1024 * 1024;
