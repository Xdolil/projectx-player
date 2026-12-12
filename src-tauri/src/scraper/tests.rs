// © 2026 Dolil — ProjectX Player (MIT)
use super::*;

#[test]
fn nettoyer_enleve_le_html() {
    assert_eq!(nettoyer("Un <b>super</b><br/>film", 100), "Un super film");
    assert_eq!(nettoyer("abcdef", 3), "abc…");
}

#[test]
fn echapper_regex_protege_les_points() {
    assert_eq!(echapper_regex("Night.mp4"), r"Night\.mp4");
}

#[tokio::test]
#[ignore]
async fn recherche_trouve_des_films() {
    let films = rechercher_films("night of the living dead".into()).await.unwrap();
    assert!(!films.is_empty());
    println!("{} films, premier : {} ({:?})", films.len(), films[0].titre, films[0].annee);
}

#[tokio::test]
#[ignore]
async fn choisit_le_bon_fichier_video() {
    let meta: MetadonneesArchive = client()
        .get(format!("{ARCHIVE}/metadata/night_of_the_living_dead_dvd"))
        .send().await.unwrap().json().await.unwrap();
    let video = choisir_video(&meta.files).unwrap();
    println!("fichier choisi : {} ({})", video.name, video.format);
    assert_eq!(video.name, "Night.mp4");
}
