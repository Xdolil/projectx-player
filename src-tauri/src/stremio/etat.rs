// © 2026 Dolil — ProjectX Player (MIT)
//! La boîte des addons installés : chargement, sauvegarde, ajout, suppression.
use super::*;

pub struct EtatStremio {
    pub(crate) addons: Mutex<Vec<Addon>>,
    pub(crate) fichier: PathBuf,
}

impl EtatStremio {
    /// Charge les addons notés dans le fichier. Premier lancement : installe ceux par défaut.
    pub fn charger(fichier: PathBuf) -> Self {
        let addons: Option<Vec<Addon>> = std::fs::read(&fichier).ok().and_then(|o| serde_json::from_slice(&o).ok());
        let premier_lancement = addons.is_none();
        let etat = EtatStremio { addons: Mutex::new(addons.unwrap_or_default()), fichier };
        if premier_lancement {
            tauri::async_runtime::block_on(async {
                for url in ADDONS_PAR_DEFAUT {
                    if let Ok(addon) = telecharger_manifest(url).await {
                        etat.addons.lock().unwrap().push(addon);
                    }
                }
            });
            etat.sauvegarder();
        }
        // Mise à jour : les installations d'avant les sous-titres reçoivent OpenSubtitles
        // une seule fois (si l'utilisateur le désinstalle ensuite, on ne le remet pas).
        let marque = etat.fichier.with_file_name("migration-sous-titres");
        if !marque.exists() {
            let a_deja = etat.addons.lock().unwrap().iter().any(|a| a.noms_ressources().iter().any(|r| r == "subtitles"));
            if !a_deja && let Ok(addon) = tauri::async_runtime::block_on(telecharger_manifest(URL_OPENSUBTITLES)) {
                etat.addons.lock().unwrap().push(addon);
                etat.sauvegarder();
            }
            let _ = std::fs::write(&marque, "ok");
        }
        etat
    }

    pub(crate) fn sauvegarder(&self) {
        if let Some(dossier) = self.fichier.parent() {
            let _ = std::fs::create_dir_all(dossier);
        }
        let addons = self.addons.lock().unwrap();
        if let Ok(json) = serde_json::to_vec_pretty(&*addons) {
            let _ = std::fs::write(&self.fichier, json);
        }
    }

    pub(crate) fn copie(&self) -> Vec<Addon> {
        self.addons.lock().unwrap().clone()
    }
}

/// Télécharge un JSON et donne une erreur claire en français si ça rate.
pub(crate) async fn obtenir_json(url: &str) -> Result<Value, String> {
    let reponse = client().get(url).send().await.map_err(|e| format!("L'addon ne répond pas : {e}"))?;
    if !reponse.status().is_success() {
        return Err(format!("L'addon a répondu {}", reponse.status()));
    }
    reponse.json().await.map_err(|e| format!("Réponse illisible : {e}"))
}

pub(crate) async fn telecharger_manifest(url: &str) -> Result<Addon, String> {
    // On accepte "stremio://…", une adresse sans "/manifest.json", etc.
    let mut url = url.trim().replacen("stremio://", "https://", 1);
    if !url.ends_with("/manifest.json") {
        url = format!("{}/manifest.json", url.trim_end_matches('/'));
    }
    let manifest: Manifest = serde_json::from_value(obtenir_json(&url).await?)
        .map_err(|e| format!("Ce n'est pas un manifest Stremio valide : {e}"))?;
    if manifest.id.is_empty() {
        return Err("Manifest sans identifiant".into());
    }
    Ok(Addon { url_manifest: url, manifest })
}

#[derive(Serialize)]
pub struct AddonInfo {
    pub(crate) id: String,
    pub(crate) nom: String,
    pub(crate) version: String,
    pub(crate) description: String,
    pub(crate) logo: Option<String>,
    pub(crate) ressources: Vec<String>,
    pub(crate) types: Vec<String>,
    pub(crate) url: String,
    pub(crate) integre: bool,
}

#[tauri::command]
pub fn liste_addons(etat: tauri::State<'_, EtatStremio>) -> Vec<AddonInfo> {
    let mut liste = vec![AddonInfo {
        id: ID_ARCHIVE.into(),
        nom: "Internet Archive".into(),
        version: "intégré".into(),
        description: "Films du domaine public d'archive.org, lus en torrent ou en direct.".into(),
        logo: Some("https://archive.org/images/glogo.png".into()),
        ressources: vec!["stream".into()],
        types: vec!["movie".into()],
        url: "https://archive.org".into(),
        integre: true,
    }];
    liste.extend(etat.copie().into_iter().map(|a| AddonInfo {
        ressources: a.noms_ressources(),
        id: a.manifest.id,
        nom: a.manifest.name,
        version: a.manifest.version,
        description: a.manifest.description,
        logo: a.manifest.logo,
        types: a.manifest.types,
        url: a.url_manifest,
        integre: false,
    }));
    liste
}

#[tauri::command]
pub async fn ajouter_addon(url: String, etat: tauri::State<'_, EtatStremio>) -> Result<String, String> {
    let addon = telecharger_manifest(&url).await?;
    let nom = addon.manifest.name.clone();
    {
        let mut addons = etat.addons.lock().unwrap();
        // Déjà installé ? On le remplace (mise à jour).
        addons.retain(|a| a.manifest.id != addon.manifest.id);
        addons.push(addon);
    }
    etat.sauvegarder();
    Ok(nom)
}

#[tauri::command]
pub fn supprimer_addon(id: String, etat: tauri::State<'_, EtatStremio>) {
    etat.addons.lock().unwrap().retain(|a| a.manifest.id != id);
    etat.sauvegarder();
}
