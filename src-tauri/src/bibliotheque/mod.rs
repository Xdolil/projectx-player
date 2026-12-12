// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  bibliotheque/ : la bibliothèque automatique (l'idée de Radarr, en
//  version intégrée et légère).
//
//  Comme une liste de courses : tu ajoutes un film (« ⭐ Ma liste »), et un
//  petit robot s'en occupe tout seul, sans ralentir l'app :
//   1. il cherche une source dans TES addons (Internet Archive d'abord) ;
//   2. il télécharge doucement (débit limité, 1 film à la fois) ;
//   3. il se met en PAUSE dès que tu regardes autre chose ;
//   4. le film fini est « gardé » : le nettoyage du cache n'y touche pas.
//
//  - mod.rs       : la liste et son fichier (ce fichier)
//  - souhait.rs   : un film de la liste et son statut
//  - sources.rs   : choisir et préparer une source (torrent, Internet Archive)
//  - http.rs      : téléchargement direct (Internet Archive), repris et bridé
//  - travail.rs   : le robot qui tourne en fond
//  - commandes.rs : ce que l'interface peut demander
// =====================================================================
use std::collections::HashSet;
use std::num::NonZeroU32;
use std::path::PathBuf;
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::time::Duration;

use librqbit::{AddTorrent, AddTorrentOptions, ManagedTorrent, Session, limits::LimitsConfig};
use std::sync::Arc;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};
use tokio::sync::Notify;

use crate::stremio::{self, EtatStremio, Flux};
use crate::torrent::{self, EtatTorrent};
use crate::video::EtatVideo;

pub mod souhait;
pub(crate) use souhait::*;
pub mod commandes;
pub(crate) use commandes::*;
pub mod sources;
pub(crate) use sources::*;
pub mod http;
pub(crate) use http::*;
pub mod travail;
pub(crate) use travail::*;
#[cfg(test)]
mod tests;

/// Combien de films se téléchargent en même temps (1 = le plus doux pour la connexion).
const MAX_ACTIFS: usize = 1;
/// Après 3 essais ratés, on arrête et on affiche « introuvable ».
const ESSAIS_MAX: u32 = 3;

#[derive(Serialize, Deserialize, Default)]
struct Fichier {
    souhaits: Vec<Souhait>,
    #[serde(default)]
    limite_mo: u32,
}

/// La boîte de la bibliothèque que Tauri garde pour nous.
pub struct EtatBibliotheque {
    pub(crate) souhaits: Mutex<Vec<Souhait>>,
    /// Débit maximum en Mo/s (0 = sans limite).
    pub(crate) limite_mo: AtomicU32,
    pub(crate) fichier: PathBuf,
    /// Où vont les films téléchargés en direct.
    pub(crate) dossier: PathBuf,
    /// Vrai pendant une lecture : les téléchargements directs s'arrêtent.
    pub(crate) pause_http: AtomicBool,
    pub(crate) http_actifs: Mutex<HashSet<String>>,
    /// Pour réveiller le robot tout de suite (film ajouté, relancé…).
    pub(crate) reveil: Notify,
}

impl EtatBibliotheque {
    pub fn charger(fichier: PathBuf, dossier: PathBuf) -> Self {
        let mut f: Fichier = std::fs::read(&fichier).ok().and_then(|o| serde_json::from_slice(&o).ok()).unwrap_or_default();
        // L'app a été fermée pendant une recherche : on recommencera.
        for s in f.souhaits.iter_mut().filter(|s| s.statut == Statut::Recherche) {
            s.statut = Statut::Attente;
        }
        EtatBibliotheque {
            souhaits: Mutex::new(f.souhaits),
            limite_mo: AtomicU32::new(f.limite_mo),
            fichier,
            dossier,
            pause_http: AtomicBool::new(false),
            http_actifs: Mutex::default(),
            reveil: Notify::new(),
        }
    }

    pub(crate) fn copie(&self) -> Vec<Souhait> {
        self.souhaits.lock().unwrap().clone()
    }

    pub(crate) fn sauvegarder(&self) {
        let json = serde_json::to_vec_pretty(&Fichier { souhaits: self.copie(), limite_mo: self.limite_mo.load(Ordering::Relaxed) });
        if let (Ok(json), Some(dossier)) = (json, self.fichier.parent()) {
            let _ = std::fs::create_dir_all(dossier);
            let _ = std::fs::write(&self.fichier, json);
        }
    }

    /// Change un film de la liste. On ne réécrit le fichier que si son statut a bougé.
    pub(crate) fn modifier(&self, id: &str, f: impl FnOnce(&mut Souhait)) {
        let change = {
            let mut liste = self.souhaits.lock().unwrap();
            let Some(s) = liste.iter_mut().find(|s| s.id == id) else { return };
            let avant = (s.statut, s.info_hash.clone(), s.essais);
            f(s);
            avant != (s.statut, s.info_hash.clone(), s.essais)
        };
        if change {
            self.sauvegarder();
        }
    }
}
