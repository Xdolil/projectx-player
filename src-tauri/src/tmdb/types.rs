// © 2026 Dolil — ProjectX Player (MIT)
//! Les morceaux d'une fiche TMDB envoyés à l'interface.
use super::*;

#[derive(Serialize)]
pub struct Personne {
    pub(crate) nom: String,
    pub(crate) role: Option<String>,
    pub(crate) photo: Option<String>,
}

#[derive(Serialize)]
pub struct BandeAnnonce {
    pub(crate) nom: String,
    /// Identifiant de la vidéo YouTube
    pub(crate) cle: String,
    pub(crate) genre: String,
    pub(crate) langue: Option<String>,
}

#[derive(Serialize)]
pub struct Reco {
    pub(crate) tmdb_id: u64,
    pub(crate) sorte: String,
    pub(crate) titre: String,
    pub(crate) affiche: Option<String>,
    pub(crate) annee: Option<String>,
    pub(crate) note: Option<f64>,
}

#[derive(Serialize)]
pub struct Fournisseur {
    pub(crate) nom: String,
    pub(crate) logo: Option<String>,
}

#[derive(Serialize, Default)]
pub struct OuRegarder {
    pub(crate) lien: Option<String>,
    pub(crate) abonnement: Vec<Fournisseur>,
    pub(crate) location: Vec<Fournisseur>,
    pub(crate) achat: Vec<Fournisseur>,
    pub(crate) gratuit: Vec<Fournisseur>,
}

#[derive(Serialize)]
pub struct FicheTmdb {
    pub(crate) tmdb_id: u64,
    pub(crate) titre: String,
    pub(crate) titre_original: Option<String>,
    pub(crate) resume: Option<String>,
    pub(crate) slogan: Option<String>,
    pub(crate) note: Option<f64>,
    pub(crate) votes: Option<u64>,
    pub(crate) genres: Vec<String>,
    pub(crate) duree: Option<u64>,
    pub(crate) date: Option<String>,
    pub(crate) affiche: Option<String>,
    pub(crate) fond: Option<String>,
    pub(crate) casting: Vec<Personne>,
    pub(crate) realisation: Vec<String>,
    pub(crate) bandes_annonces: Vec<BandeAnnonce>,
    pub(crate) recommandations: Vec<Reco>,
    pub(crate) ou_regarder: OuRegarder,
}

pub(crate) fn fournisseurs(v: &Value) -> Vec<Fournisseur> {
    v.as_array()
        .map(|l| {
            l.iter()
                .map(|f| Fournisseur { nom: f["provider_name"].as_str().unwrap_or("?").to_string(), logo: image(&f["logo_path"], "w92") })
                .collect()
        })
        .unwrap_or_default()
}
