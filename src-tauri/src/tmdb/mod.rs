// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  tmdb/ : la connexion à The Movie Database (themoviedb.org)
//
//  TMDB apporte ce que Cinemeta n'a pas : les résumés et titres TRADUITS
//  dans la langue de l'app, le casting avec photos, les bandes-annonces
//  (YouTube) dans ta langue, des recommandations, et "où regarder"
//  légalement (Netflix, Prime…) dans ton pays.
//
//  La clé officielle de l'app est intégrée au programme, brouillée (voir
//  build.rs et cle.rs). Chacun peut quand même mettre SA clé (v3 ou jeton
//  v4 « eyJ… ») dans les Réglages : elle passe alors avant l'officielle.
// =====================================================================
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Duration;

use serde::Serialize;
use serde_json::Value;

pub mod cle;
pub(crate) use cle::*;
pub mod types;
pub(crate) use types::*;
pub mod fiche;
pub(crate) use fiche::*;
#[cfg(test)]
mod tests;

const API: &str = "https://api.themoviedb.org/3";

const IMAGES: &str = "https://image.tmdb.org/t/p";

pub struct EtatTmdb {
    cle: Mutex<Option<String>>,
    fichier: PathBuf,
}

impl EtatTmdb {
    pub fn charger(fichier: PathBuf) -> Self {
        let mut cle = std::fs::read_to_string(&fichier).ok().map(|c| c.trim().to_string()).filter(|c| !c.is_empty());
        // Ancienne copie en clair de la clé officielle sur le disque : on l'efface.
        if cle.is_some() && cle == cle_officielle() {
            let _ = std::fs::remove_file(&fichier);
            cle = None;
        }
        EtatTmdb { cle: Mutex::new(cle), fichier }
    }
    fn cle(&self) -> Result<String, String> {
        self.cle.lock().unwrap().clone().or_else(cle_officielle).ok_or_else(|| "Pas de clé TMDB (Réglages → TMDB)".to_string())
    }
}

fn client() -> reqwest::Client {
    reqwest::Client::builder()
        .user_agent("ProjectXPlayer/0.1 (projet etudiant)")
        .timeout(Duration::from_secs(15))
        .build()
        .expect("client HTTP")
}

/// Appelle l'API TMDB (avec la clé v3 en paramètre, ou le jeton v4 en en-tête).
async fn appeler(cle: &str, chemin: &str, parametres: &[(&str, &str)]) -> Result<Value, String> {
    let mut requete = client().get(format!("{API}{chemin}")).query(parametres);
    requete = if cle.starts_with("eyJ") { requete.bearer_auth(cle) } else { requete.query(&[("api_key", cle)]) };
    // `without_url` : l'adresse contient la clé, elle ne doit jamais s'afficher.
    let reponse = requete.send().await.map_err(|e| format!("TMDB injoignable : {}", e.without_url()))?;
    match reponse.status().as_u16() {
        200 => reponse.json().await.map_err(|e| e.without_url().to_string()),
        401 => Err("Clé TMDB refusée (vérifie-la dans les Réglages)".into()),
        404 => Err("Introuvable sur TMDB".into()),
        code => Err(format!("TMDB a répondu {code}")),
    }
}

/// "fr" → ("fr-FR", "FR") : la langue des textes et le pays (pour "où regarder").
fn langue_et_pays(langue: &str) -> (String, String) {
    let pays = match langue {
        "en" => "US",
        "ar" => "MA",
        "es" => "ES",
        "de" => "DE",
        _ => "FR",
    };
    (format!("{langue}-{pays}"), pays.to_string())
}

fn image(chemin: &Value, taille: &str) -> Option<String> {
    chemin.as_str().map(|c| format!("{IMAGES}/{taille}{c}"))
}

#[tauri::command]
/// Quelle clé est utilisée : "perso", "officielle" ou "aucune" (jamais la clé elle-même).
pub fn tmdb_configure(etat: tauri::State<'_, EtatTmdb>) -> &'static str {
    match (etat.cle.lock().unwrap().is_some(), cle_officielle().is_some()) {
        (true, _) => "perso",
        (false, true) => "officielle",
        _ => "aucune",
    }
}

/// Vérifie la clé auprès de TMDB puis l'enregistre (vide = retour à la clé officielle).
#[tauri::command]
pub async fn regler_cle_tmdb(cle: String, etat: tauri::State<'_, EtatTmdb>) -> Result<(), String> {
    let cle = cle.trim().to_string();
    if cle.is_empty() {
        *etat.cle.lock().unwrap() = None;
        let _ = std::fs::remove_file(&etat.fichier);
        return Ok(());
    }
    appeler(&cle, "/configuration", &[]).await?; // la clé marche-t-elle ?
    if let Some(dossier) = etat.fichier.parent() {
        let _ = std::fs::create_dir_all(dossier);
    }
    std::fs::write(&etat.fichier, &cle).map_err(|e| e.to_string())?;
    *etat.cle.lock().unwrap() = Some(cle);
    Ok(())
}
