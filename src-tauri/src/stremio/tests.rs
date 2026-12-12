// © 2026 Dolil — ProjectX Player (MIT)
use super::*;

#[tokio::test]
#[ignore]
async fn cinemeta_et_archive() {
    let cinemeta = telecharger_manifest("https://v3-cinemeta.strem.io").await.unwrap();
    assert!(cinemeta.gere("meta", "movie", "tt0063350"));
    assert!(!cinemeta.gere("stream", "movie", "tt0063350"));
    let metas = charger_catalogue(&cinemeta, "movie", "top", "search=night%20of%20the%20living%20dead").await.unwrap();
    println!("Cinemeta : {} résultats, premier {} ({:?})", metas.len(), metas[0].nom, metas[0].annee);
    let flux = flux_archive("Night of the Living Dead", Some("1968")).await;
    println!("Archive : {} sources, première {:?}", flux.len(), flux.first().map(|f| &f.titre));
    assert!(!flux.is_empty());
}

#[test]
fn decode_les_vieux_srt() {
    assert_eq!(decoder_texte(&[0xEF, 0xBB, 0xBF, b'a']), "a");
    assert_eq!(decoder_texte(&[b'c', 0xE9]), "cé"); // "cé" en Windows-1252
}

#[tokio::test]
#[ignore]
async fn opensubtitles_repond() {
    let os = telecharger_manifest(URL_OPENSUBTITLES).await.unwrap();
    assert!(os.gere("subtitles", "movie", "tt0063350"));
    let json = obtenir_json(&format!("{}/subtitles/movie/tt0063350.json", os.base())).await.unwrap();
    let liste = json["subtitles"].as_array().cloned().unwrap_or_default();
    let fr = liste.iter().filter(|s| s["lang"] == "fre").count();
    println!("OpenSubtitles : {} sous-titres ({} en français)", liste.len(), fr);
    if let Some(url) = liste.first().and_then(|s| s["url"].as_str()) {
        let t = decoder_texte(&client().get(url).send().await.unwrap().bytes().await.unwrap());
        println!("premier fichier : {} caractères, début {:?}", t.len(), t.lines().take(3).collect::<Vec<_>>());
    }
    assert!(!liste.is_empty());
}
