// © 2026 Dolil — ProjectX Player (MIT)
//! La fiche détaillée d'un film ou d'une série (avec ses épisodes).
use super::*;

#[derive(Serialize)]
pub struct Video {
    pub(crate) id: String,
    pub(crate) titre: String,
    pub(crate) saison: Option<u32>,
    pub(crate) episode: Option<u32>,
    pub(crate) date: Option<String>,
    pub(crate) miniature: Option<String>,
}

#[derive(Serialize)]
pub struct Meta {
    pub(crate) id: String,
    #[serde(rename = "type")]
    pub(crate) type_: String,
    pub(crate) nom: String,
    pub(crate) affiche: Option<String>,
    pub(crate) fond: Option<String>,
    pub(crate) logo: Option<String>,
    pub(crate) description: Option<String>,
    pub(crate) annee: Option<String>,
    pub(crate) duree: Option<String>,
    pub(crate) note: Option<String>,
    pub(crate) genres: Vec<String>,
    pub(crate) videos: Vec<Video>,
    /// Bandes-annonces YouTube fournies par l'addon (identifiants de vidéo).
    pub(crate) bandes_annonces: Vec<String>,
}

#[tauri::command]
pub async fn meta_stremio(sorte: String, id: String, etat: tauri::State<'_, EtatStremio>) -> Result<Meta, String> {
    let addons = etat.copie();
    let addon = addons.iter().find(|a| a.gere("meta", &sorte, &id)).ok_or("Aucun addon ne fournit cette fiche")?;
    let json = obtenir_json(&format!("{}/meta/{sorte}/{}.json", addon.base(), encoder_url(&id))).await?;
    let m = &json["meta"];
    let nombre = |v: &Value, cle: &str| v.get(cle).and_then(Value::as_u64).map(|n| n as u32);
    let mut videos: Vec<Video> = m["videos"]
        .as_array()
        .map(|liste| {
            liste
                .iter()
                .filter_map(|v| {
                    Some(Video {
                        id: texte(v, "id")?,
                        titre: texte(v, "name").or_else(|| texte(v, "title")).unwrap_or_default(),
                        saison: nombre(v, "season"),
                        episode: nombre(v, "episode").or_else(|| nombre(v, "number")),
                        date: texte(v, "released"),
                        miniature: texte(v, "thumbnail"),
                    })
                })
                .collect()
        })
        .unwrap_or_default();
    videos.sort_by_key(|v| (v.saison.unwrap_or(0), v.episode.unwrap_or(0)));
    Ok(Meta {
        id: texte(m, "id").unwrap_or(id),
        type_: texte(m, "type").unwrap_or(sorte),
        nom: texte(m, "name").unwrap_or_default(),
        affiche: texte(m, "poster"),
        fond: texte(m, "background"),
        logo: texte(m, "logo"),
        description: texte(m, "description"),
        annee: texte(m, "releaseInfo").or_else(|| texte(m, "year")),
        duree: texte(m, "runtime"),
        note: texte(m, "imdbRating"),
        genres: m["genres"].as_array().map(|g| g.iter().filter_map(|x| x.as_str().map(String::from)).collect()).unwrap_or_default(),
        videos,
        bandes_annonces: {
            // Cinemeta : "trailerStreams": [{ "ytId": … }] ou "trailers": [{ "source": … }]
            let mut ids: Vec<String> = m["trailerStreams"].as_array().map(|l| l.iter().filter_map(|t| texte(t, "ytId")).collect()).unwrap_or_default();
            ids.extend(m["trailers"].as_array().map(|l| l.iter().filter_map(|t| texte(t, "source")).collect::<Vec<_>>()).unwrap_or_default());
            // Chaque vidéo apparaît dans les deux listes : on garde chaque identifiant une seule fois.
            let mut vus = std::collections::HashSet::new();
            ids.retain(|id| vus.insert(id.clone()));
            ids
        },
    })
}
