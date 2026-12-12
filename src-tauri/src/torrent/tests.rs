// © 2026 Dolil — ProjectX Player (MIT)
use super::*;

#[test]
fn reconnait_les_sources() {
    assert!(analyser_source("magnet:?xt=urn:btih:abc").is_ok());
    assert!(analyser_source("08ada5a7a6183aae1e09d831df6748d566095a10").is_ok());
    assert!(analyser_source("https://exemple.org/film.torrent").is_ok());
    assert!(analyser_source("bonjour").is_err());
}

/// Vrai test réseau : Sintel (film libre) → métadonnées → préchargement → URL.
#[tokio::test(flavor = "multi_thread")]
#[ignore]
async fn magnet_reel_avec_prechargement() {
    let dossier = std::env::temp_dir().join("projectx-test-torrent");
    let options = SessionOptions {
        dht: Some(DhtSessionConfig { persistence: None, ..Default::default() }),
        trackers: trackers_publics(),
        ..Default::default()
    };
    let session = Session::new_with_opts(dossier, options).await.unwrap();
    let messages = std::sync::Arc::new(std::sync::Mutex::new(Vec::<String>::new()));
    let m2 = messages.clone();
    let canal: Channel<Progression> = Channel::new(move |corps| {
        if let tauri::ipc::InvokeResponseBody::Json(j) = corps { m2.lock().unwrap().push(j); }
        Ok(())
    });
    // Comme une source d'addon : juste l'info hash, AUCUN tracker dans le lien.
    let magnet = "08ada5a7a6183aae1e09d831df6748d566095a10";
    let debut = Instant::now();
    let d = ajouter_et_preparer(&session, analyser_source(magnet).unwrap(), None, &canal, None).await.unwrap();
    let messages = messages.lock().unwrap();
    println!("prêt en {:?} : {} ({}) — {} messages, dernier : {:?}", debut.elapsed(), d.url, d.nom, messages.len(), messages.last());
    assert!(d.url.contains("/stream/"));
}

#[test]
fn retrouve_l_id_dans_l_url() {
    assert_eq!(id_dans_url("http://127.0.0.1:3030/torrents/7/stream/2"), Some(7));
    assert_eq!(id_dans_url("https://archive.org/download/x.mp4"), None);
}

#[test]
fn fabrique_un_magnet() {
    let m = magnet_depuis_hash("abc", "Mon film", &["udp://t.org:80".into()]);
    assert_eq!(m, "magnet:?xt=urn:btih:abc&dn=Mon%20film&tr=udp%3A%2F%2Ft.org%3A80");
}

/// La chaîne COMPLÈTE de l'app : torrent → guichet HTTP → lecteur alhazen.
/// On mesure le temps jusqu'à la première image (le bug « CHARGEMENT… » sans fin).
#[tokio::test(flavor = "multi_thread")]
#[ignore]
async fn torrent_jusqu_a_l_image() {
    let dossier = std::env::temp_dir().join("projectx-test-chaine");
    let session = lancer_moteur_torrent(dossier).await.unwrap();
    let canal: Channel<Progression> = Channel::new(|_| Ok(()));
    let source = std::env::var("PROJECTX_TEST_MAGNET").unwrap_or("08ada5a7a6183aae1e09d831df6748d566095a10".into());
    let debut = Instant::now();
    let d = ajouter_et_preparer(&session, analyser_source(&source).unwrap(), None, &canal, None).await.unwrap();
    println!("préchargé en {:?} → {}", debut.elapsed(), d.url);
    let url = d.url.clone();
    let lecteur = tokio::task::spawn_blocking(move || {
        let config = alhazen_core::PlayerConfig { autoplay: true, max_output_size: Some((1280, 720)), packet_queue_len: 512, frame_queue_len: 8, ..Default::default() };
        alhazen_core::Player::open(alhazen_core::Source::parse(&url).unwrap(), config)
    })
    .await
    .unwrap();
    let lecteur = match lecteur { Ok(l) => l, Err(e) => panic!("ouverture : {e}") };
    println!("ouvert en {:?}, durée {:?}", debut.elapsed(), lecteur.duration());
    let ouvert = Instant::now();
    let mut premiere = None;
    while ouvert.elapsed() < Duration::from_secs(60) {
        if lecteur.current_frame().is_some() && premiere.is_none() {
            premiere = Some(ouvert.elapsed());
            println!("PREMIÈRE IMAGE après {:?}", ouvert.elapsed());
        }
        if premiere.is_some_and(|p| ouvert.elapsed() > p + Duration::from_secs(3)) { break }
        if ouvert.elapsed().as_secs().is_multiple_of(5) { println!("{:>2} s : position {:?}, {}", ouvert.elapsed().as_secs(), lecteur.position(), lecteur.debug_snapshot().lines().next().unwrap_or("")); }
        tokio::time::sleep(Duration::from_millis(1000)).await;
    }
    println!("état final {:?}, position {:?}\n{}", lecteur.state(), lecteur.position(), lecteur.debug_snapshot());
    assert!(premiere.is_some(), "aucune image en 60 s");
}

#[test]
fn repare_les_vieilles_adresses_du_guichet() {
    let port = PORT_GUICHET.get().copied().unwrap_or(3030);
    assert_eq!(reparer_url_guichet("http://127.0.0.1:3030/torrents/4/stream/2"), format!("http://127.0.0.1:{port}/torrents/4/stream/2"));
    assert_eq!(reparer_url_guichet("http://127.0.0.1:1420/index.html"), "http://127.0.0.1:1420/index.html");
}
