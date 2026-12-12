// © 2026 Dolil — ProjectX Player (MIT)
//! Les sources pour regarder (vidéo, torrent, Internet Archive) et leur lecture.
use super::*;

#[derive(Serialize, Deserialize, Clone)]
pub struct Flux {
    pub(crate) addon: String,
    pub(crate) nom: String,
    pub(crate) titre: String,
    pub(crate) genre: String, // "http", "torrent", "archive" ou "externe"
    pub(crate) url: Option<String>,
    pub(crate) info_hash: Option<String>,
    pub(crate) index_fichier: Option<usize>,
    #[serde(default)]
    pub(crate) trackers: Vec<String>,
    pub(crate) archive_id: Option<String>,
}

pub(crate) fn flux_depuis_json(addon: &str, s: &Value) -> Option<Flux> {
    let nom = texte(s, "name").unwrap_or_else(|| addon.to_string());
    let titre = texte(s, "title").or_else(|| texte(s, "description")).unwrap_or_default();
    let mut flux = Flux {
        addon: addon.to_string(),
        nom,
        titre,
        genre: String::new(),
        url: None,
        info_hash: None,
        index_fichier: None,
        trackers: Vec::new(),
        archive_id: None,
    };
    if let Some(hash) = texte(s, "infoHash") {
        flux.genre = "torrent".into();
        flux.info_hash = Some(hash);
        flux.index_fichier = s.get("fileIdx").and_then(Value::as_u64).map(|i| i as usize);
        // "sources": ["tracker:udp://…", "dht:…"] → on garde les trackers.
        flux.trackers = s["sources"]
            .as_array()
            .map(|l| l.iter().filter_map(|x| x.as_str()?.strip_prefix("tracker:").map(String::from)).collect())
            .unwrap_or_default();
    } else if let Some(url) = texte(s, "url") {
        flux.genre = "http".into();
        flux.url = Some(url);
    } else if let Some(url) = texte(s, "externalUrl") {
        flux.genre = "externe".into();
        flux.url = Some(url);
    } else {
        // Dernière possibilité : une vidéo YouTube (sinon, ce n'est pas une source).
        let yt = texte(s, "ytId")?;
        flux.genre = "externe".into();
        flux.url = Some(format!("https://www.youtube.com/watch?v={yt}"));
    }
    Some(flux)
}

/// L'addon intégré : cherche sur archive.org un film du même titre (et de la même année).
pub(crate) async fn flux_archive(nom: &str, annee: Option<&str>) -> Vec<Flux> {
    let mots: String = nom.chars().map(|c| if c.is_alphanumeric() { c } else { ' ' }).collect();
    let mots = mots.split_whitespace().collect::<Vec<_>>().join(" ");
    if mots.is_empty() {
        return Vec::new();
    }
    let mut q = format!("collection:feature_films AND mediatype:movies AND title:({mots})");
    if let Some(a) = annee.and_then(|a| a.get(..4)).filter(|a| a.chars().all(|c| c.is_ascii_digit())) {
        q.push_str(&format!(" AND year:{a}"));
    }
    let url = format!(
        "https://archive.org/advancedsearch.php?q={}&fl[]=identifier&fl[]=title&fl[]=year&sort[]=downloads+desc&rows=3&output=json",
        encoder_url(&q)
    );
    let Ok(json) = obtenir_json(&url).await else { return Vec::new() };
    json["response"]["docs"]
        .as_array()
        .map(|docs| {
            docs.iter()
                .filter_map(|d| {
                    let id = texte(d, "identifier")?;
                    Some(Flux {
                        addon: "Internet Archive".into(),
                        nom: "Internet Archive".into(),
                        titre: format!("{} ({}) · domaine public", texte(d, "title").unwrap_or_default(), texte(d, "year").unwrap_or_default()),
                        genre: "archive".into(),
                        url: None,
                        info_hash: None,
                        index_fichier: None,
                        trackers: Vec::new(),
                        archive_id: Some(id),
                    })
                })
                .collect()
        })
        .unwrap_or_default()
}

/// Demande les sources à tous les addons qui en fournissent.
#[tauri::command]
pub async fn flux_stremio(
    sorte: String,
    id: String,
    nom: Option<String>,
    annee: Option<String>,
    etat: tauri::State<'_, EtatStremio>,
) -> Result<Vec<Flux>, String> {
    let mut tous = Vec::new();
    if sorte == "movie"
        && let Some(nom) = &nom
    {
        tous.extend(flux_archive(nom, annee.as_deref()).await);
    }
    for addon in etat.copie().iter().filter(|a| a.gere("stream", &sorte, &id)) {
        let url = format!("{}/stream/{sorte}/{}.json", addon.base(), encoder_url(&id));
        if let Ok(json) = obtenir_json(&url).await {
            let liste = json["streams"].as_array().cloned().unwrap_or_default();
            tous.extend(liste.iter().filter_map(|s| flux_depuis_json(&addon.manifest.name, s)));
        }
    }
    // Les sources lisibles dans ProjectX Player d'abord, les liens externes à la fin.
    tous.sort_by_key(|f| f.genre == "externe");
    Ok(tous)
}

/// Lance une source : renvoie l'adresse que le lecteur doit ouvrir.
#[tauri::command]
pub async fn lire_flux(
    flux: Flux,
    attente_max_s: Option<u64>,
    canal: Channel<Progression>,
    etat: tauri::State<'_, EtatTorrent>,
) -> Result<Lecture, String> {
    match flux.genre.as_str() {
        "http" => Ok(Lecture { url: flux.url.ok_or("Source sans adresse")?, mode: "http".into() }),
        "archive" => {
            scraper::lire_film_archive(&flux.archive_id.ok_or("Source sans identifiant")?, &etat.session, &canal).await
        }
        "torrent" => {
            let hash = flux.info_hash.ok_or("Source sans info hash")?;
            let magnet = torrent::magnet_depuis_hash(&hash, &flux.titre, &flux.trackers);
            let demarrage = torrent::ajouter_et_preparer(
                &etat.session,
                librqbit::AddTorrent::from_url(magnet),
                flux.index_fichier,
                &canal,
                attente_max_s.map(std::time::Duration::from_secs),
            )
            .await?;
            Ok(Lecture { url: demarrage.url, mode: "torrent".into() })
        }
        _ => Err("Cette source s'ouvre dans le navigateur".into()),
    }
}
