// © 2026 Dolil — ProjectX Player (MIT)
use super::*;


fn flux(genre: &str, nom: &str, titre: &str) -> Flux {
    Flux {
        addon: "test".into(),
        nom: nom.into(),
        titre: titre.into(),
        genre: genre.into(),
        url: None,
        info_hash: None,
        index_fichier: None,
        trackers: Vec::new(),
        archive_id: None,
    }
}

#[test]
fn lit_les_seeders() {
    assert_eq!(seeders(&flux("torrent", "Torrentio\n1080p", "Film.mkv\n👤 42 💾 1.4 GB")), 42);
    assert_eq!(seeders(&flux("torrent", "Source", "sans info")), 0);
}

#[test]
fn une_recherche_coupee_recommence() {
    let fichier = std::env::temp_dir().join("projectx-test-biblio.json");
    let json = r#"{"souhaits":[{"id":"tt1","titre":"A","annee":null,"affiche":null,"statut":"recherche"}],"limite_mo":2}"#;
    std::fs::write(&fichier, json).unwrap();
    let etat = EtatBibliotheque::charger(fichier, std::env::temp_dir());
    assert!(etat.copie()[0].statut == Statut::Attente);
    assert_eq!(etat.limite_mo.load(Ordering::Relaxed), 2);
}

/// Vrai téléchargement d'un film du domaine public (Internet Archive) :
/// bridé à 1 Mo/s, mis en pause, puis repris là où il s'était arrêté.
#[tokio::test(flavor = "multi_thread")]
#[ignore]
async fn archive_bridee_pause_et_reprise() {
    let dossier = std::env::temp_dir().join("projectx-test-biblio");
    let _ = std::fs::remove_dir_all(&dossier);
    let biblio = std::sync::Arc::new(EtatBibliotheque::charger(dossier.join("liste.json"), dossier.clone()));
    biblio.limite_mo.store(1, Ordering::Relaxed);

    // Comme le robot : la recherche Internet Archive par titre et année.
    let sources = stremio::flux_archive("Night of the Living Dead", Some("1968")).await;
    let f = sources.first().expect("Internet Archive doit trouver le film");
    let (url, chemin, taille) = preparer_http(f, &dossier, "tt0063350").await.unwrap();
    println!("{url}\n→ {chemin} ({:.0} Mo)", taille as f64 / 1048576.0);
    let mut s: Souhait = serde_json::from_str(r#"{"id":"tt0063350","titre":"NOTLD","annee":"1968","affiche":null,"statut":"telechargement"}"#).unwrap();
    (s.url_http, s.chemin, s.taille) = (Some(url), Some(chemin.clone()), taille);
    biblio.souhaits.lock().unwrap().push(s);

    // 1) 15 s de téléchargement, puis pause (comme si une lecture commençait).
    let b = biblio.clone();
    let tache = tokio::spawn(async move { boucle(&b, "tt0063350").await });
    tokio::time::sleep(Duration::from_secs(15)).await;
    biblio.pause_http.store(true, Ordering::Relaxed);
    assert_eq!(tache.await.unwrap(), Ok(false), "la pause doit arrêter le téléchargement");
    let apres_pause = std::fs::metadata(&chemin).unwrap().len();
    let mo_s = apres_pause as f64 / 15.0 / 1048576.0;
    println!("pause : {:.1} Mo en 15 s → {mo_s:.2} Mo/s", apres_pause as f64 / 1048576.0);
    assert!(apres_pause > 0 && mo_s < 1.3, "bridage à 1 Mo/s");

    // 2) Fin de la lecture : il reprend AU MÊME ENDROIT (Range), sans recommencer.
    biblio.pause_http.store(false, Ordering::Relaxed);
    let b = biblio.clone();
    let tache = tokio::spawn(async move { boucle(&b, "tt0063350").await });
    tokio::time::sleep(Duration::from_secs(5)).await;
    biblio.pause_http.store(true, Ordering::Relaxed);
    let _ = tache.await.unwrap();
    let apres_reprise = std::fs::metadata(&chemin).unwrap().len();
    println!("reprise : {:.1} Mo", apres_reprise as f64 / 1048576.0);
    assert!(apres_reprise > apres_pause, "la reprise doit continuer le fichier");
}
