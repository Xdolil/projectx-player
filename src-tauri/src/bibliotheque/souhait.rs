// © 2026 Dolil — ProjectX Player (MIT)
//! Un film de la liste (« souhait ») et où il en est.
use super::*;

/// Où en est un film de la liste.
#[derive(Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Statut {
    Attente,
    Recherche,
    Telechargement,
    Pret,
    Introuvable,
}

/// Un film de la liste (noté dans bibliotheque.json).
#[derive(Clone, Serialize, Deserialize)]
pub struct Souhait {
    pub id: String, // identifiant IMDb (tt…)
    pub titre: String,
    pub annee: Option<String>,
    pub affiche: Option<String>,
    pub statut: Statut,
    #[serde(default)]
    pub info_hash: Option<String>,
    #[serde(default)]
    pub index_fichier: Option<usize>,
    #[serde(default)]
    pub source: Option<String>,
    /// Téléchargement direct (Internet Archive) : l'adresse, le fichier, sa taille.
    #[serde(default)]
    pub url_http: Option<String>,
    #[serde(default)]
    pub chemin: Option<String>,
    #[serde(default)]
    pub taille: u64,
    #[serde(default)]
    pub message: Option<String>,
    #[serde(default)]
    pub essais: u32,
    #[serde(default)]
    pub prochain_essai: u64,
    /// Ces deux-là ne sont pas notés : recalculés toutes les 5 s.
    #[serde(skip)]
    pub progression: f64,
    #[serde(skip)]
    pub vitesse_mbps: f64,
}
