// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  video/ : le moteur vidéo (alhazen) et ses commandes
//
//  alhazen lit la vidéo (fichier ou URL), la décode avec les décodeurs de
//  Windows (carte graphique) et joue le son tout seul. Les images sont
//  préparées pour l'interface par images.rs (compression JPEG en parallèle).
//
//  Pour ouvrir une vidéo, on essaie dans l'ordre :
//   1. la lecture DIRECTE (la plus légère) ;
//   2. ffmpeg en "remux" : il relit la source (avec l'identité de VLC et les
//      en-têtes IPTV) et la recopie sans réencoder la vidéo ;
//   3. ffmpeg en "transcodage" : il réencode en H.264 (formats exotiques).
//  On gère aussi le choix des pistes (audio, qualité, sous-titres intégrés).
// =====================================================================
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use alhazen_core::hls::Variant;
use alhazen_core::{Player, PlayerConfig, PlayerState, Source};
use serde::{Deserialize, Serialize};

use crate::images::Preparateur;
use crate::source::{self, SourcePreparee};
use crate::transcodage::{self, Options, Pistes};

// ---------------------------------------------------------------------
//  Réglages (modifiés depuis l'écran "Réglages" de l'interface)
// ---------------------------------------------------------------------

pub mod etat;
pub(crate) use etat::*;
pub mod ouvrir;
pub(crate) use ouvrir::*;
pub mod pistes;
pub(crate) use pistes::*;
pub mod controles;
pub(crate) use controles::*;
#[cfg(test)]
mod tests;

#[derive(Clone, Serialize, Deserialize)]
pub struct Reglages {
    /// Envoyer les images en JPEG plutôt qu'en brut.
    pub compression: bool,
    /// Qualité JPEG, de 40 (léger) à 95 (très fidèle).
    pub qualite_jpeg: u8,
    /// Hauteur maximale de l'image affichée (0 = automatique : jusqu'à 1440p).
    pub hauteur_max: u32,
    /// "auto" (seulement si la vidéo est illisible), "toujours" ou "jamais".
    pub transcodage: String,
    /// Hauteur de la vidéo recompressée par ffmpeg.
    pub hauteur_transcodage: u32,
}

impl Default for Reglages {
    fn default() -> Self {
        Reglages { compression: true, qualite_jpeg: 82, hauteur_max: 0, transcodage: "auto".into(), hauteur_transcodage: 720 }
    }
}
