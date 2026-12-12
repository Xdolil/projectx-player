// © 2026 Dolil — ProjectX Player (MIT)
//! La boîte des torrents : la session, ceux qu'on garde, la date d'utilisation.
use super::*;

/// La boîte que Tauri garde pour nous : le badge vers l'usine, et la liste
/// des torrents que l'utilisateur veut GARDER (tous les autres sont du cache
/// de streaming, supprimé après la lecture).
pub struct EtatTorrent {
    pub session: Arc<Session>,
    pub(crate) gardes: Mutex<HashSet<String>>, // info hash en hexadécimal
    pub(crate) fichier_gardes: PathBuf,
    /// Quand chaque torrent a été regardé pour la dernière fois (secondes depuis 1970).
    pub(crate) utilisation: Mutex<std::collections::HashMap<String, u64>>,
    pub(crate) fichier_utilisation: PathBuf,
}

impl EtatTorrent {
    pub fn nouveau(session: Arc<Session>, fichier_gardes: PathBuf) -> Self {
        let lire = |f: &PathBuf| std::fs::read(f).ok();
        let gardes = lire(&fichier_gardes).and_then(|o| serde_json::from_slice(&o).ok()).unwrap_or_default();
        let fichier_utilisation = fichier_gardes.with_file_name("cache-utilisation.json");
        let utilisation = lire(&fichier_utilisation).and_then(|o| serde_json::from_slice(&o).ok()).unwrap_or_default();
        EtatTorrent {
            session,
            gardes: Mutex::new(gardes),
            fichier_gardes,
            utilisation: Mutex::new(utilisation),
            fichier_utilisation,
        }
    }

    pub(crate) fn derniere_utilisation(&self, handle: &ManagedTorrent) -> u64 {
        self.utilisation.lock().unwrap().get(&handle.info_hash().as_string()).copied().unwrap_or(0)
    }

    pub(crate) fn marquer(&self, handle: &ManagedTorrent) {
        let maintenant = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_secs());
        let json = {
            let mut u = self.utilisation.lock().unwrap();
            u.insert(handle.info_hash().as_string(), maintenant);
            serde_json::to_vec(&*u)
        };
        if let Ok(json) = json {
            let _ = std::fs::write(&self.fichier_utilisation, json);
        }
    }

    /// Le dossier où librqbit range les films (pour le Garde-place).
    pub(crate) fn session_dossier(&self) -> PathBuf {
        crate::stockage::dossier_cache()
    }

    pub(crate) fn est_garde(&self, handle: &ManagedTorrent) -> bool {
        self.gardes.lock().unwrap().contains(&handle.info_hash().as_string())
    }

    pub(crate) fn sauvegarder(&self) {
        if let Some(dossier) = self.fichier_gardes.parent() {
            let _ = std::fs::create_dir_all(dossier);
        }
        if let Ok(json) = serde_json::to_vec(&*self.gardes.lock().unwrap()) {
            let _ = std::fs::write(&self.fichier_gardes, json);
        }
    }
}

/// Les nouvelles qu'on envoie à l'interface pendant le démarrage.
#[derive(Clone, Serialize)]
#[serde(tag = "etape", rename_all = "snake_case")]
pub enum Progression {
    /// On cherche les pairs pour obtenir la liste des fichiers.
    Metadonnees { secondes: u64 },
    /// On télécharge le début et la fin du film.
    Prechargement { pourcentage: f64, vitesse_mbps: f64, pairs: usize },
}

/// Ce que React reçoit quand le film est prêt.
#[derive(Serialize)]
pub struct Demarrage {
    pub url: String,
    pub nom: String,
}
