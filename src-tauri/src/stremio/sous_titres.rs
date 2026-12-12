// © 2026 Dolil — ProjectX Player (MIT)
//! Les sous-titres proposés par les addons (OpenSubtitles…) et les fichiers .srt.
use super::*;

#[derive(Serialize)]
pub struct SousTitreDistant {
    pub(crate) addon: String,
    pub(crate) langue: String,
    pub(crate) url: String,
}

/// Les sous-titres proposés par les addons pour un film ou un épisode.
#[tauri::command]
pub async fn sous_titres_stremio(
    sorte: String,
    id: String,
    etat: tauri::State<'_, EtatStremio>,
) -> Result<Vec<SousTitreDistant>, String> {
    let mut liste = Vec::new();
    for addon in etat.copie().iter().filter(|a| a.gere("subtitles", &sorte, &id)) {
        let url = format!("{}/subtitles/{sorte}/{}.json", addon.base(), encoder_url(&id));
        if let Ok(json) = obtenir_json(&url).await {
            for st in json["subtitles"].as_array().cloned().unwrap_or_default() {
                if let (Some(url), Some(langue)) = (texte(&st, "url"), texte(&st, "lang")) {
                    liste.push(SousTitreDistant { addon: addon.manifest.name.clone(), langue, url });
                }
            }
        }
    }
    Ok(liste)
}

/// Transforme les octets d'un fichier de sous-titres en texte. Beaucoup de vieux
/// .srt français sont en "Windows-1252" (pas en UTF-8) : on gère les deux.
pub(crate) fn decoder_texte(octets: &[u8]) -> String {
    let octets = octets.strip_prefix(&[0xEF, 0xBB, 0xBF][..]).unwrap_or(octets); // marque BOM
    match std::str::from_utf8(octets) {
        Ok(t) => t.to_string(),
        Err(_) => octets.iter().map(|&o| o as char).collect(), // Latin-1 / Windows-1252
    }
}

#[tauri::command]
pub async fn telecharger_sous_titres(url: String) -> Result<String, String> {
    let reponse = client().get(&url).send().await.map_err(|e| format!("Sous-titres injoignables : {e}"))?;
    let octets = reponse.bytes().await.map_err(|e| e.to_string())?;
    Ok(decoder_texte(&octets))
}

/// Lit un petit fichier texte du disque (sous-titres .srt/.vtt, playlist .m3u…).
#[tauri::command]
pub fn lire_fichier_texte(chemin: String) -> Result<String, String> {
    std::fs::read(&chemin).map(|o| decoder_texte(&o)).map_err(|e| e.to_string())
}
