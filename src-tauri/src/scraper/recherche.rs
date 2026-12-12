// © 2026 Dolil — ProjectX Player (MIT)
//! La recherche de films libres sur Internet Archive.
use super::*;

/// Un film dans les résultats (ce que React reçoit).
#[derive(Serialize)]
pub struct Film {
    pub(crate) identifiant: String,
    pub(crate) titre: String,
    pub(crate) annee: Option<String>,
    pub(crate) description: String,
    pub(crate) affiche: String,
    pub(crate) telechargements: u64,
}

/// Archive.org renvoie parfois un texte, parfois une liste, parfois un nombre :
/// cette petite fonction transforme tout ça en texte simple.
pub(crate) fn en_texte(valeur: Option<&Value>) -> Option<String> {
    match valeur? {
        Value::String(s) => Some(s.clone()),
        Value::Number(n) => Some(n.to_string()),
        Value::Array(liste) => en_texte(liste.first()),
        _ => None,
    }
}

/// Enlève les balises HTML (<br>, <a>…) et raccourcit le texte.
pub(crate) fn nettoyer(html: &str, longueur_max: usize) -> String {
    let mut texte = String::new();
    let mut dans_balise = false;
    for c in html.chars() {
        match c {
            '<' => dans_balise = true,
            '>' => {
                dans_balise = false;
                texte.push(' ');
            }
            _ if !dans_balise => texte.push(c),
            _ => {}
        }
    }
    let texte = texte.split_whitespace().collect::<Vec<_>>().join(" ");
    if texte.chars().count() > longueur_max {
        texte.chars().take(longueur_max).collect::<String>() + "…"
    } else {
        texte
    }
}

/// Cherche des films. Une recherche vide renvoie les films les plus populaires.
#[tauri::command]
pub async fn rechercher_films(requete: String) -> Result<Vec<Film>, String> {
    // On garde seulement lettres, chiffres et espaces : les autres caractères
    // ont un sens spécial dans le langage de recherche d'archive.org.
    let mots: String = requete
        .chars()
        .map(|c| if c.is_alphanumeric() { c } else { ' ' })
        .collect();
    let mots = mots.split_whitespace().collect::<Vec<_>>().join(" ");

    let mut q = String::from("collection:feature_films AND mediatype:movies");
    if !mots.is_empty() {
        q.push_str(&format!(" AND (title:({mots}) OR subject:({mots}))"));
    }

    let mut url = Url::parse(&format!("{ARCHIVE}/advancedsearch.php")).unwrap();
    url.query_pairs_mut()
        .append_pair("q", &q)
        .append_pair("fl[]", "identifier")
        .append_pair("fl[]", "title")
        .append_pair("fl[]", "year")
        .append_pair("fl[]", "description")
        .append_pair("fl[]", "downloads")
        .append_pair("sort[]", "downloads desc")
        .append_pair("rows", "36")
        .append_pair("output", "json");

    let reponse: Value = client()
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Archive.org ne répond pas : {e}"))?
        .json()
        .await
        .map_err(|e| format!("Réponse illisible : {e}"))?;

    let documents = reponse["response"]["docs"].as_array().cloned().unwrap_or_default();
    Ok(documents
        .iter()
        .filter_map(|doc| {
            let identifiant = en_texte(doc.get("identifier"))?;
            Some(Film {
                titre: en_texte(doc.get("title")).unwrap_or_else(|| identifiant.clone()),
                annee: en_texte(doc.get("year")),
                description: nettoyer(&en_texte(doc.get("description")).unwrap_or_default(), 220),
                affiche: format!("{ARCHIVE}/services/img/{identifiant}"),
                telechargements: doc["downloads"].as_u64().unwrap_or(0),
                identifiant,
            })
        })
        .collect())
}
