// © 2026 Dolil — ProjectX Player (MIT)
//! Construire la fiche complète d'un film / d'une série depuis TMDB.
use super::*;

/// Toutes les infos TMDB d'un film ou d'une série, à partir de son identifiant IMDb (tt…).
#[tauri::command]
pub async fn tmdb_fiche(imdb_id: String, sorte: String, langue: String, etat: tauri::State<'_, EtatTmdb>) -> Result<FicheTmdb, String> {
    let cle = etat.cle()?;
    let (langue_complete, pays) = langue_et_pays(&langue);
    let imdb = imdb_id.split(':').next().unwrap_or(&imdb_id).to_string(); // "tt123:1:2" → "tt123"

    // 1) IMDb → TMDB
    let trouve = appeler(&cle, &format!("/find/{imdb}"), &[("external_source", "imdb_id"), ("language", &langue_complete)]).await?;
    let (cle_liste, chemin) = if sorte == "series" { ("tv_results", "tv") } else { ("movie_results", "movie") };
    let tmdb_id = trouve[cle_liste][0]["id"].as_u64().ok_or("Introuvable sur TMDB")?;

    // 2) La fiche complète en un seul appel (append_to_response)
    let videos_langues = format!("{langue},en,null");
    let d = appeler(
        &cle,
        &format!("/{chemin}/{tmdb_id}"),
        &[
            ("language", &langue_complete),
            ("append_to_response", "videos,credits,recommendations,watch/providers"),
            ("include_video_language", &videos_langues),
        ],
    )
    .await?;

    let mut bandes: Vec<BandeAnnonce> = d["videos"]["results"]
        .as_array()
        .map(|l| {
            l.iter()
                .filter(|v| v["site"] == "YouTube")
                .filter_map(|v| {
                    Some(BandeAnnonce {
                        nom: v["name"].as_str()?.to_string(),
                        cle: v["key"].as_str()?.to_string(),
                        genre: v["type"].as_str().unwrap_or("").to_string(),
                        langue: v["iso_639_1"].as_str().map(String::from),
                    })
                })
                .collect()
        })
        .unwrap_or_default();
    // D'abord les bandes-annonces dans ta langue, puis les "Trailer" avant les teasers/extraits.
    bandes.sort_by_key(|b| (b.langue.as_deref() != Some(langue.as_str()), b.genre != "Trailer"));

    let pr = &d["watch/providers"]["results"][pays.as_str()];
    Ok(FicheTmdb {
        tmdb_id,
        titre: d["title"].as_str().or(d["name"].as_str()).unwrap_or("").to_string(),
        titre_original: d["original_title"].as_str().or(d["original_name"].as_str()).map(String::from),
        resume: d["overview"].as_str().filter(|s| !s.is_empty()).map(String::from),
        slogan: d["tagline"].as_str().filter(|s| !s.is_empty()).map(String::from),
        note: d["vote_average"].as_f64(),
        votes: d["vote_count"].as_u64(),
        genres: d["genres"].as_array().map(|g| g.iter().filter_map(|x| x["name"].as_str().map(String::from)).collect()).unwrap_or_default(),
        duree: d["runtime"].as_u64().or(d["episode_run_time"][0].as_u64()),
        date: d["release_date"].as_str().or(d["first_air_date"].as_str()).map(String::from),
        affiche: image(&d["poster_path"], "w500"),
        fond: image(&d["backdrop_path"], "w1280"),
        casting: d["credits"]["cast"]
            .as_array()
            .map(|l| {
                l.iter()
                    .take(16)
                    .map(|p| Personne {
                        nom: p["name"].as_str().unwrap_or("?").to_string(),
                        role: p["character"].as_str().filter(|s| !s.is_empty()).map(String::from),
                        photo: image(&p["profile_path"], "w185"),
                    })
                    .collect()
            })
            .unwrap_or_default(),
        realisation: d["credits"]["crew"]
            .as_array()
            .map(|l| l.iter().filter(|p| p["job"] == "Director").filter_map(|p| p["name"].as_str().map(String::from)).collect())
            .or_else(|| d["created_by"].as_array().map(|l| l.iter().filter_map(|p| p["name"].as_str().map(String::from)).collect()))
            .unwrap_or_default(),
        bandes_annonces: bandes,
        recommandations: d["recommendations"]["results"]
            .as_array()
            .map(|l| {
                l.iter()
                    .take(18)
                    .filter_map(|r| {
                        Some(Reco {
                            tmdb_id: r["id"].as_u64()?,
                            sorte: sorte.clone(),
                            titre: r["title"].as_str().or(r["name"].as_str())?.to_string(),
                            affiche: image(&r["poster_path"], "w342"),
                            annee: r["release_date"].as_str().or(r["first_air_date"].as_str()).and_then(|d| d.get(..4)).map(String::from),
                            note: r["vote_average"].as_f64(),
                        })
                    })
                    .collect()
            })
            .unwrap_or_default(),
        ou_regarder: OuRegarder {
            lien: pr["link"].as_str().map(String::from),
            abonnement: fournisseurs(&pr["flatrate"]),
            location: fournisseurs(&pr["rent"]),
            achat: fournisseurs(&pr["buy"]),
            gratuit: fournisseurs(&pr["free"]),
        },
    })
}

/// Une recommandation TMDB → son identifiant IMDb (pour ouvrir sa fiche et ses sources).
#[tauri::command]
pub async fn tmdb_vers_imdb(tmdb_id: u64, sorte: String, etat: tauri::State<'_, EtatTmdb>) -> Result<String, String> {
    let cle = etat.cle()?;
    let chemin = if sorte == "series" { "tv" } else { "movie" };
    let ids = appeler(&cle, &format!("/{chemin}/{tmdb_id}/external_ids"), &[]).await?;
    ids["imdb_id"].as_str().filter(|s| !s.is_empty()).map(String::from).ok_or_else(|| "Pas d'identifiant IMDb pour ce titre".into())
}
