// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  lib.rs : le "tableau électrique" de l'app. On y branche les modules
//  et on dit à Tauri quelles commandes React a le droit d'appeler.
// =====================================================================
mod bibliotheque; // src/bibliotheque/ (dossier) : la bibliothèque automatique (liste + robot)
mod images; //      src/images.rs      : préparation des images du lecteur (JPEG en parallèle)
mod portable; //    src/portable.rs    : mode portable (données à côté du .exe)
mod reseau; //      src/reseau.rs      : test de la vitesse de connexion
mod scraper; //     src/scraper/ (dossier) : recherche de films (Internet Archive) + lecture hybride
mod tmdb; //        src/tmdb/ (dossier) : themoviedb.org (traductions, casting, bandes-annonces…)
mod serveur; //     src/serveur.rs     : mini serveur HTTP local (vidéos ffmpeg, images du lecteur)
mod source;
mod stockage; //    src/stockage.rs    : le Garde-place (10 Go toujours libres) + infos disque //      src/source.rs      : préparer une source (IPTV, en-têtes, playlists)
mod stremio; //     src/stremio/ (dossier) : addons compatibles Stremio (catalogues, fiches, sources)
mod torrent; //     src/torrent/ (dossier) : librqbit (téléchargement + guichet de streaming)
mod transcodage; // src/transcodage/ (dossier) : ffmpeg recompresse les vidéos difficiles
mod video; //       src/video/ (dossier) : alhazen (décodage vidéo + son)

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Mode portable : `portable.txt` à côté du .exe garde toutes les données
    // dans `./donnees` (Tauri applique l'override au cache et au webview aussi).
    let mut context = tauri::generate_context!();
    if portable::actif() {
        context.config_mut().app.app_directories_override =
            Some(tauri::utils::config::AppDirectoriesOverride::Root("./donnees".into()));
    }

    tauri::Builder::default()
        // Une seule copie de l'app : si on la relance, on ramène la fenêtre déjà ouverte
        // (deux copies = deux moteurs torrent qui se marchent dessus).
        .plugin(tauri_plugin_single_instance::init(|app, _arguments, _dossier| {
            if let Some(fenetre) = app.get_webview_window("main") {
                let _ = fenetre.unminimize();
                let _ = fenetre.set_focus();
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            // Cache de streaming : AppData\Local\<identifiant de l'app>\cache (pas Téléchargements :
            // les films ne sont pas gardés, ils sont supprimés après la lecture).
            let dossier = app.path().app_local_data_dir()?.join("cache");
            stockage::retenir(dossier.clone(), app.path().app_local_data_dir()?.join("bibliotheque"));
            // `setup` n'est pas async : on attend ici que les moteurs soient prêts.
            let session = tauri::async_runtime::block_on(async {
                serveur::lancer().await?;
                torrent::lancer_moteur_torrent(dossier).await
            })?;
            // Les addons installés sont notés dans le dossier de données de l'app.
            let fichier_addons = app.path().app_data_dir()?.join("addons.json");
            let fichier_gardes = app.path().app_data_dir()?.join("torrents-gardes.json");

            // On confie les boîtes à Tauri, qui les prêtera aux commandes.
            app.manage(torrent::EtatTorrent::nouveau(session, fichier_gardes));
            app.manage(video::EtatVideo::default());
            app.manage(stremio::EtatStremio::charger(fichier_addons));
            app.manage(tmdb::EtatTmdb::charger(app.path().app_data_dir()?.join("tmdb-cle.txt")));
            app.manage(bibliotheque::EtatBibliotheque::charger(
                app.path().app_data_dir()?.join("bibliotheque.json"),
                app.path().app_local_data_dir()?.join("bibliotheque"),
            ));
            // Le robot de la bibliothèque tourne en fond pendant toute la vie de l'app.
            tauri::async_runtime::spawn(bibliotheque::travailler(app.handle().clone()));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            scraper::rechercher_films,
            tmdb::tmdb_configure,
            tmdb::regler_cle_tmdb,
            tmdb::tmdb_fiche,
            tmdb::tmdb_vers_imdb,
            scraper::lire_film,
            stremio::liste_addons,
            stremio::ajouter_addon,
            stremio::supprimer_addon,
            stremio::catalogues_stremio,
            stremio::catalogue_stremio,
            stremio::rechercher_stremio,
            stremio::meta_stremio,
            stremio::flux_stremio,
            stremio::lire_flux,
            torrent::demarrer_torrent,
            torrent::ouvrir_torrent_octets,
            torrent::liste_torrents,
            torrent::supprimer_torrent,
            torrent::garder_torrent,
            torrent::nettoyer_cache,
            torrent::taille_cache,
            torrent::pause_inactifs,
            torrent::marquer_lecture,
            torrent::stats_torrent,
            torrent::regler_prechargement,
            reseau::tester_connexion,
            stremio::sous_titres_stremio,
            stremio::telecharger_sous_titres,
            stremio::lire_fichier_texte,
            video::ouvrir_video,
            video::port_images,
            video::infos_video,
            video::lecture_pause,
            video::aller_a,
            video::regler_volume,
            video::taille_affichage,
            video::fermer_video,
            video::appliquer_reglages,
            video::ffmpeg_present,
            video::pistes_video,
            video::choisir_pistes,
            video::choisir_variante,
            video::choisir_langue_hls,
            video::sous_titres_integres,
            video::basculer_muet,
            stockage::infos_stockage,
            transcodage::installer_ffmpeg,
            bibliotheque::biblio_liste,
            bibliotheque::biblio_ajouter,
            bibliotheque::biblio_supprimer,
            bibliotheque::biblio_relancer,
            bibliotheque::biblio_limite,
            bibliotheque::biblio_regler_limite,
        ])
        .run(context)
        .expect("error while running tauri application");
}
