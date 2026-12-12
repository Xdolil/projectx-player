// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  transcodage/ : ffmpeg au service du lecteur (comme le serveur Stremio)
//
//  ffmpeg relit la vidéo d'origine (torrent, HTTP ou fichier) et produit
//  en direct un flux MPEG-TS servi par un mini serveur HTTP local, que le
//  lecteur alhazen lit comme n'importe quelle URL. Selon les options :
//
//   - QUALITÉ : hauteur choisie (1080p, 720p, 480p, 360p) → la vidéo est
//     réencodée en H.264. Sans hauteur, la vidéo est COPIÉE telle quelle
//     ("remux") : aucun réencodage, ça ne coûte presque rien.
//   - AUDIO   : on choisit la piste (VF, VO…), convertie en AAC stéréo
//     (ça règle aussi les sons DTS/TrueHD que Windows ne lit pas).
//   - SOUS-TITRES INTÉGRÉS : la piste choisie est écrite en WebVTT dans un
//     fichier, AU RYTHME de la lecture (ffmpeg n'avance que quand le
//     lecteur consomme la vidéo) : pas besoin de télécharger tout le film.
//
//  Un flux produit par ffmpeg n'est pas "seekable" : pour avancer, on
//  relance ffmpeg à la bonne position (-ss).
// =====================================================================
use std::collections::HashMap;
use std::path::PathBuf;
use std::process::Stdio;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

use serde::Serialize;
use serde_json::Value;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;
use tokio::process::Command;

pub mod programme;
pub(crate) use programme::*;
pub mod pistes;
pub(crate) use pistes::*;
pub mod flux;
pub(crate) use flux::*;
#[cfg(test)]
mod tests;

/// Les flux demandés : jeton → ce que ffmpeg doit faire.
static TACHES: OnceLock<Mutex<HashMap<u64, Tache>>> = OnceLock::new();

static PROCHAIN_JETON: AtomicU64 = AtomicU64::new(1);

/// Le dernier message d'erreur de ffmpeg pour chaque flux (pour l'afficher à l'utilisateur).
static ERREURS: OnceLock<Mutex<HashMap<u64, String>>> = OnceLock::new();

fn erreurs() -> &'static Mutex<HashMap<u64, String>> {
    ERREURS.get_or_init(Default::default)
}

/// Le message d'erreur de ffmpeg pour une URL créée par `creer_url` (s'il y en a un).
pub fn erreur_ffmpeg(url: &str) -> Option<String> {
    let jeton: u64 = url.rsplit('/').next()?.trim_end_matches(".ts").parse().ok()?;
    erreurs().lock().unwrap().get(&jeton).cloned()
}

/// Ce que l'utilisateur a choisi dans le menu du lecteur.
#[derive(Clone, Default, Debug)]
pub struct Options {
    /// Hauteur de l'image (None = vidéo d'origine copiée sans réencodage).
    pub hauteur: Option<u32>,
    /// Numéro de la piste audio (parmi les pistes audio). None = la première.
    pub audio: Option<usize>,
    /// Piste de sous-titres intégrée à extraire, et le fichier .vtt où l'écrire.
    pub sous_titre: Option<(usize, PathBuf)>,
    /// En-têtes HTTP à envoyer à la source (User-Agent, Referer… des chaînes IPTV).
    pub entetes: Vec<(String, String)>,
}

/// Le "nom de lecteur" envoyé aux serveurs : beaucoup de serveurs IPTV
/// n'acceptent que les lecteurs connus comme VLC.
pub const AGENT_PAR_DEFAUT: &str = "VLC/3.0.21 LibVLC/3.0.21";

#[derive(Clone)]
pub(crate) struct Tache {
    pub(crate) source: String,
    pub(crate) debut: f64,
    pub(crate) options: Options,
}

fn taches() -> &'static Mutex<HashMap<u64, Tache>> {
    TACHES.get_or_init(Default::default)
}

/// Sous Windows, on lance ffmpeg sans ouvrir de fenêtre noire.
fn commande(programme: &str) -> Command {
    let mut c = Command::new(trouver_programme(programme));
    #[cfg(windows)]
    c.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    c
}

