// © 2026 Dolil — ProjectX Player (MIT)
use super::*;
use std::time::Instant;

/// La chaîne complète en 4K : décodage + préparation des images (2 compresseurs).
/// Lancer avec : PROJECTX_TEST_4K=chemin cargo test video -- --ignored --nocapture
#[test]
#[ignore]
fn images_4k_fluides() {
    let Ok(fichier) = std::env::var("PROJECTX_TEST_4K") else { return };
    for (largeur, hauteur) in [(2560u32, 1440u32), (3840, 2160)] {
        let config = PlayerConfig {
            autoplay: true,
            max_output_size: Some((largeur, hauteur)),
            audio_output: alhazen_core::audio::AudioOutputConfig::Disabled,
            packet_queue_len: 512,
            frame_queue_len: 8,
            ..Default::default()
        };
        let lecteur = Arc::new(Player::open(Source::parse(&fichier).unwrap(), config).unwrap());
        let reglages = Arc::new(Mutex::new(Reglages::default()));
        let images = Preparateur::demarrer(lecteur.clone(), reglages);
        let (mut vues, mut derniere, mut ko) = (0, 0u64, 0);
        let fin = Instant::now() + Duration::from_secs(6);
        while Instant::now() < fin {
            if let Some(i) = images.image_apres(derniere) {
                derniere = i.numero;
                vues += 1;
                ko += i.octets.len() / 1024;
            }
            std::thread::sleep(Duration::from_millis(4));
        }
        println!("{largeur}x{hauteur} : {:.1} images JPEG prêtes/s ({} Ko/image)", vues as f64 / 6.0, ko / vues.max(1));
        assert!(vues as f64 / 6.0 > 24.0, "pas assez fluide");
    }
}

/// Chaque codec audio des torrents populaires, SON ACTIVÉ (comme dans l'app).
/// PROJECTX_TEST_CODECS=dossier cargo test codecs_audio -- --ignored --nocapture
#[test]
#[ignore]
fn codecs_audio() {
    let Ok(dossier) = std::env::var("PROJECTX_TEST_CODECS") else { return };
    let mut fichiers: Vec<_> = std::fs::read_dir(dossier).unwrap().flatten().map(|e| e.path()).filter(|p| std::fs::metadata(p).is_ok_and(|m| m.len() > 0)).collect();
    fichiers.sort();
    for f in fichiers {
        let config = PlayerConfig { autoplay: true, max_output_size: Some((1280, 720)), packet_queue_len: 512, frame_queue_len: 8, ..Default::default() };
        let debut = Instant::now();
        let lecteur = match Player::open(Source::parse(f.to_str().unwrap()).unwrap(), config) {
            Ok(l) => l,
            Err(e) => { println!("{:?} : ERREUR À L'OUVERTURE {e}", f.file_name().unwrap()); continue }
        };
        let ouvert = debut.elapsed();
        let (mut images, mut derniere) = (0, None);
        let fin = Instant::now() + Duration::from_secs(3);
        while Instant::now() < fin {
            if let Some(i) = lecteur.current_frame()
                && derniere != Some(i.pts())
            {
                images += 1;
                derniere = Some(i.pts());
            }
            std::thread::sleep(Duration::from_millis(5));
        }
        println!("{:?} : ouvert en {ouvert:?}, {images} images en 3 s, position {:?}, son {}, état {:?}",
            f.file_name().unwrap(), lecteur.position(), lecteur.has_audio(), lecteur.state());
        if images < 30 { println!("   {}", lecteur.debug_snapshot()); }
    }
}
