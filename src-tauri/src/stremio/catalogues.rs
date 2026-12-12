// © 2026 Dolil — ProjectX Player (MIT)
//! Les catalogues (rangées d'affiches) et la recherche dans tous les addons.
use super::*;

#[derive(Serialize, Clone)]
pub struct CatalogueInfo {
    pub(crate) addon_id: String,
    pub(crate) addon_nom: String,
    #[serde(rename = "type")]
    pub(crate) type_: String,
    pub(crate) id: String,
    pub(crate) nom: String,
    pub(crate) recherche: bool,
    pub(crate) genres: Vec<String>,
    /// Ce catalogue ne marche qu'avec un genre choisi.
    pub(crate) genre_obligatoire: bool,
}

/// Un film ou une série dans une liste (ce que React reçoit).
#[derive(Serialize)]
pub struct MetaApercu {
    pub(crate) id: String,
    #[serde(rename = "type")]
    pub(crate) type_: String,
    pub(crate) nom: String,
    pub(crate) affiche: Option<String>,
    pub(crate) annee: Option<String>,
    pub(crate) description: Option<String>,
    pub(crate) note: Option<String>,
    pub(crate) fond: Option<String>,
    pub(crate) logo: Option<String>,
    pub(crate) genres: Vec<String>,
}

pub(crate) fn texte(v: &Value, cle: &str) -> Option<String> {
    match v.get(cle)? {
        Value::String(s) if !s.is_empty() => Some(s.clone()),
        Value::Number(n) => Some(n.to_string()),
        _ => None,
    }
}

pub(crate) fn apercu(v: &Value, type_defaut: &str) -> Option<MetaApercu> {
    Some(MetaApercu {
        id: texte(v, "id")?,
        type_: texte(v, "type").unwrap_or_else(|| type_defaut.to_string()),
        nom: texte(v, "name").unwrap_or_default(),
        affiche: texte(v, "poster"),
        annee: texte(v, "releaseInfo").or_else(|| texte(v, "year")),
        description: texte(v, "description"),
        note: texte(v, "imdbRating"),
        fond: texte(v, "background"),
        logo: texte(v, "logo"),
        genres: v["genres"].as_array().map(|g| g.iter().filter_map(|x| x.as_str().map(String::from)).collect()).unwrap_or_default(),
    })
}

/// Les catalogues qu'on peut parcourir (sans recherche obligatoire).
#[tauri::command]
pub fn catalogues_stremio(etat: tauri::State<'_, EtatStremio>) -> Vec<CatalogueInfo> {
    etat.copie()
        .iter()
        .flat_map(|addon| {
            addon.manifest.catalogs.iter().filter(|c| c.obligatoires().iter().all(|o| o == "genre" && !c.genres().is_empty())).map(move |c| CatalogueInfo {
                addon_id: addon.manifest.id.clone(),
                addon_nom: addon.manifest.name.clone(),
                type_: c.type_.clone(),
                id: c.id.clone(),
                nom: c.name.clone().unwrap_or_else(|| c.id.clone()),
                recherche: c.gere_recherche(),
                genres: c.genres(),
                genre_obligatoire: c.obligatoires().iter().any(|o| o == "genre"),
            })
        })
        .collect()
}

pub(crate) async fn charger_catalogue(addon: &Addon, type_: &str, id: &str, extra: &str) -> Result<Vec<MetaApercu>, String> {
    let url = if extra.is_empty() {
        format!("{}/catalog/{type_}/{}.json", addon.base(), encoder_url(id))
    } else {
        format!("{}/catalog/{type_}/{}/{extra}.json", addon.base(), encoder_url(id))
    };
    let json = obtenir_json(&url).await?;
    Ok(json["metas"].as_array().map(|l| l.iter().filter_map(|m| apercu(m, type_)).collect()).unwrap_or_default())
}

#[tauri::command]
pub async fn catalogue_stremio(
    addon_id: String,
    sorte: String,
    id: String,
    sauter: Option<u32>,
    genre: Option<String>,
    etat: tauri::State<'_, EtatStremio>,
) -> Result<Vec<MetaApercu>, String> {
    let addon = etat.copie().into_iter().find(|a| a.manifest.id == addon_id).ok_or("Addon introuvable")?;
    // Les "extra" s'écrivent comme une petite requête : genre=Action&skip=100
    let mut extras = Vec::new();
    if let Some(g) = genre.filter(|g| !g.is_empty()) {
        extras.push(format!("genre={}", encoder_url(&g)));
    }
    if let Some(s) = sauter.filter(|&s| s > 0) {
        extras.push(format!("skip={s}"));
    }
    let extra = extras.join("&");
    charger_catalogue(&addon, &sorte, &id, &extra).await
}

#[derive(Serialize)]
pub struct ResultatRecherche {
    pub(crate) catalogue: CatalogueInfo,
    pub(crate) metas: Vec<MetaApercu>,
}

/// Cherche dans tous les catalogues qui savent chercher.
#[tauri::command]
pub async fn rechercher_stremio(
    recherche: String,
    etat: tauri::State<'_, EtatStremio>,
) -> Result<Vec<ResultatRecherche>, String> {
    let extra = format!("search={}", encoder_url(recherche.trim()));
    let mut resultats = Vec::new();
    for addon in etat.copie() {
        for c in addon.manifest.catalogs.iter().filter(|c| c.gere_recherche()) {
            // On ignore les catalogues qui exigent autre chose que la recherche (genre…).
            if c.obligatoires().iter().any(|o| o != "search") {
                continue;
            }
            if let Ok(metas) = charger_catalogue(&addon, &c.type_, &c.id, &extra).await
                && !metas.is_empty()
            {
                resultats.push(ResultatRecherche {
                    catalogue: CatalogueInfo {
                        addon_id: addon.manifest.id.clone(),
                        addon_nom: addon.manifest.name.clone(),
                        type_: c.type_.clone(),
                        id: c.id.clone(),
                        nom: c.name.clone().unwrap_or_else(|| c.id.clone()),
                        recherche: true,
                        genres: Vec::new(),
                        genre_obligatoire: false,
                    },
                    metas,
                });
            }
        }
    }
    Ok(resultats)
}
