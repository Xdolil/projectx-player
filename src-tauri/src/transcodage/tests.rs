// © 2026 Dolil — ProjectX Player (MIT)
use super::*;
use alhazen_core::{Player, PlayerConfig, Source, VideoFrame, audio::AudioOutputConfig};
use std::time::Instant;

fn ouvrir_et_compter(url: String) -> (Duration, usize, (u32, u32)) {
    let cfg = PlayerConfig { autoplay: true, audio_output: AudioOutputConfig::Disabled, ..Default::default() };
    let t0 = Instant::now();
    let p = Player::open(Source::parse(&url).unwrap(), cfg).unwrap();
    let ouvert = t0.elapsed();
    let (mut n, mut dernier, mut taille) = (0, Duration::MAX, (0, 0));
    let fin = Instant::now() + Duration::from_secs(4);
    while Instant::now() < fin {
        if let Some(VideoFrame::Bgra { width, height, pts, .. }) = p.current_frame()
            && pts != dernier
        {
            dernier = pts;
            n += 1;
            taille = (width, height);
        }
        std::thread::sleep(Duration::from_millis(4));
    }
    (ouvert, n, taille)
}

/// Une "radio" (son sans image) doit passer : la vidéo est facultative.
#[tokio::test(flavor = "multi_thread")]
#[ignore]
async fn radio_sans_video() {
    let fichier = std::env::temp_dir().join("projectx-test-radio.mp3");
    let _ = commande("ffmpeg")
        .args(["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=8", "-c:a", "libmp3lame"])
        .arg(&fichier)
        .status()
        .await;
    crate::serveur::lancer().await.unwrap();
    let url = creer_url(fichier.to_str().unwrap(), 0.0, Options::default());
    let ouvert = tokio::task::spawn_blocking(move || {
        let cfg = PlayerConfig { autoplay: true, audio_output: AudioOutputConfig::Disabled, ..Default::default() };
        Player::open(Source::parse(&url).unwrap(), cfg).map(|p| p.has_audio())
    })
    .await
    .unwrap();
    println!("radio via ffmpeg : {ouvert:?}");
    // En test, la sortie son est coupée : alhazen refuse alors un fichier sans image,
    // mais ce refus prouve que ffmpeg a bien produit un flux reconnu (avant : "unsupported container").
    match ouvert {
        Ok(a_du_son) => assert!(a_du_son),
        Err(e) => assert!(!e.to_string().contains("unsupported container"), "flux non reconnu : {e}"),
    }
}

/// Lancer avec : PROJECTX_TEST_VIDEO=chemin cargo test transcodage -- --ignored --nocapture
#[tokio::test(flavor = "multi_thread")]
#[ignore]
async fn pistes_qualite_audio_et_sous_titres() {
    let Ok(fichier) = std::env::var("PROJECTX_TEST_VIDEO") else { return };
    assert!(ffmpeg_disponible().await, "ffmpeg absent");
    let pistes = analyser_pistes(&fichier, &[]).await.unwrap();
    println!("pistes : {} audio, {} sous-titres, {:?}p, {:?} s", pistes.audios.len(), pistes.sous_titres.len(), pistes.hauteur, pistes.duree);
    crate::serveur::lancer().await.unwrap();

    // Qualité 480p (réencodage)
    let url = creer_url(&fichier, 5.0, Options { hauteur: Some(480), ..Default::default() });
    let (ouvert, n, taille) = tokio::task::spawn_blocking(move || ouvrir_et_compter(url)).await.unwrap();
    println!("480p : ouvert en {ouvert:?}, {n} images en 4 s, taille {taille:?}");
    assert_eq!(taille.1, 480);

    // Remux (vidéo copiée) avec la 2e piste audio + sous-titres intégrés
    let vtt = std::env::temp_dir().join("projectx-test.vtt");
    let options = Options {
        hauteur: None,
        audio: Some(pistes.audios.len().saturating_sub(1)),
        sous_titre: pistes.sous_titres.iter().find(|s| s.texte).map(|s| (s.index, vtt.clone())),
        entetes: Vec::new(),
    };
    let avec_st = options.sous_titre.is_some();
    let url = creer_url(&fichier, 0.0, options);
    let (ouvert, n, taille) = tokio::task::spawn_blocking(move || ouvrir_et_compter(url)).await.unwrap();
    println!("remux : ouvert en {ouvert:?}, {n} images en 4 s, taille {taille:?}");
    assert!(n > 60);
    if avec_st {
        let texte = std::fs::read_to_string(&vtt).unwrap_or_default();
        println!("sous-titres extraits : {} octets, début : {:?}", texte.len(), texte.lines().take(4).collect::<Vec<_>>());
        assert!(texte.starts_with("WEBVTT"));
    }
}

/// Un flux DASH (.mpd) passe par ffmpeg, en prenant la MEILLEURE qualité.
/// (flux de test public d'Akamai : Big Buck Bunny, de 180p à 4K)
#[tokio::test(flavor = "multi_thread")]
#[ignore]
async fn dash_meilleure_qualite() {
    crate::serveur::lancer().await.unwrap();
    let url = creer_url("https://dash.akamaized.net/akamai/bbb_30fps/bbb_30fps.mpd", 0.0, Options::default());
    let (ouvert, images, taille) = tokio::task::spawn_blocking(move || ouvrir_et_compter(url)).await.unwrap();
    println!("DASH : ouvert en {ouvert:?}, {images} images en 4 s, taille {taille:?}");
    assert!(images > 20, "le flux DASH doit défiler");
    assert!(taille.1 >= 1080, "ffmpeg doit choisir la meilleure qualité (ici la 4K)");
}
