// © 2026 Dolil — ProjectX Player (MIT)
//! Ajouter un torrent, trouver la vidéo, précharger le début et la fin.
use super::*;

/// Extensions qu'on considère comme des vidéos.
pub(crate) const EXTENSIONS_VIDEO: [&str; 10] = ["mkv", "mp4", "m4v", "webm", "avi", "mov", "ts", "m2ts", "wmv", "mpg"];

/// Le plus gros fichier vidéo du torrent (ou, à défaut, le plus gros fichier).
pub(crate) fn trouver_fichier_video(handle: &ManagedTorrent) -> Result<usize, String> {
    handle
        .with_metadata(|meta| {
            let est_video = |nom: &Path| {
                nom.extension()
                    .and_then(|e| e.to_str())
                    .is_some_and(|e| EXTENSIONS_VIDEO.contains(&e.to_lowercase().as_str()))
            };
            let fichiers = meta.file_infos.iter().enumerate();
            fichiers
                .clone()
                .filter(|(_, f)| est_video(&f.relative_filename))
                .max_by_key(|(_, f)| f.len)
                .or_else(|| fichiers.max_by_key(|(_, f)| f.len))
                .map(|(index, _)| index)
        })
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Ce torrent ne contient aucun fichier".to_string())
}

pub(crate) fn nombre_pairs(handle: &ManagedTorrent) -> (usize, f64) {
    let stats = handle.stats();
    stats
        .live
        .as_ref()
        .map_or((0, 0.0), |l| (l.snapshot.peer_stats.live as usize, l.download_speed.mbps))
}

/// Lit le début et la fin du fichier : librqbit télécharge ces morceaux EN PRIORITÉ.
pub async fn precharger(
    handle: &Arc<ManagedTorrent>,
    index: usize,
    canal: &Channel<Progression>,
    sans_progres_max: Duration,
) -> Result<(), String> {
    let mut flux = handle.clone().stream(index).await.map_err(|e| e.to_string())?;
    let longueur = flux.len();

    // Les morceaux à lire : [début] puis [fin] (ou tout le fichier s'il est petit).
    let tete = TAILLE_TETE.load(std::sync::atomic::Ordering::Relaxed);
    let morceaux: Vec<(u64, u64)> = if longueur <= tete + TAILLE_QUEUE {
        vec![(0, longueur)]
    } else {
        vec![(0, tete), (longueur - TAILLE_QUEUE, TAILLE_QUEUE)]
    };
    let total: u64 = morceaux.iter().map(|(_, taille)| taille).sum();

    let mut lu_total = 0u64;
    let mut tampon = vec![0u8; 256 * 1024];
    let mut dernier_message = Instant::now() - Duration::from_secs(1);

    for (debut, taille) in morceaux {
        flux.seek(SeekFrom::Start(debut)).await.map_err(|e| e.to_string())?;
        let mut reste = taille;
        while reste > 0 {
            let a_lire = tampon.len().min(reste as usize);
            let lecture = tokio::time::timeout(sans_progres_max, flux.read(&mut tampon[..a_lire])).await;
            let n = match lecture {
                Err(_) => return Err("Les pairs sont trop lents : rien reçu depuis 2 minutes.".into()),
                Ok(Err(e)) => return Err(e.to_string()),
                Ok(Ok(0)) => break,
                Ok(Ok(n)) => n as u64,
            };
            reste -= n;
            lu_total += n;
            if dernier_message.elapsed() > Duration::from_millis(300) {
                dernier_message = Instant::now();
                let (pairs, vitesse_mbps) = nombre_pairs(handle);
                let _ = canal.send(Progression::Prechargement {
                    pourcentage: lu_total as f64 * 100.0 / total.max(1) as f64,
                    vitesse_mbps,
                    pairs,
                });
            }
        }
    }
    Ok(())
}

/// Ajoute un torrent, attend sa liste de fichiers, choisit la vidéo, précharge.
pub async fn ajouter_et_preparer(
    session: &Arc<Session>,
    ajout: AddTorrent<'static>,
    index_impose: Option<usize>,
    canal: &Channel<Progression>,
    attente_max: Option<Duration>,
) -> Result<Demarrage, String> {
    let attente_max = attente_max.unwrap_or(ATTENTE_METADONNEES);
    let options = AddTorrentOptions {
        overwrite: true,
        ..Default::default()
    };

    // 1) On attend la liste des fichiers, en donnant des nouvelles chaque seconde.
    let debut = Instant::now();
    let ajout = session.add_torrent(ajout, Some(options));
    tokio::pin!(ajout);
    let mut horloge = tokio::time::interval(Duration::from_secs(1));
    let reponse = loop {
        tokio::select! {
            resultat = &mut ajout => break resultat.map_err(|e| format!("librqbit : {e:#}"))?,
            _ = horloge.tick() => {
                if debut.elapsed() > attente_max {
                    return Err(format!(
                        "Aucun pair n'a répondu en {} s : cette source est sûrement morte (0 seeders).",
                        attente_max.as_secs()
                    ));
                }
                let _ = canal.send(Progression::Metadonnees { secondes: debut.elapsed().as_secs() });
            }
        }
    };
    let handle = reponse.into_handle().ok_or("Le torrent n'a pas pu être ajouté")?;

    // Un torrent mis en pause dans la bibliothèque doit repartir.
    if handle.is_paused() {
        let _ = session.unpause(&handle).await;
    }

    // 2) Le bon fichier, et on ne télécharge QUE lui (utile pour les packs de séries).
    let index = match index_impose {
        Some(i) => i,
        None => trouver_fichier_video(&handle)?,
    };
    let _ = session.update_only_files(&handle, &HashSet::from([index])).await;

    // 3) Préchargement du début et de la fin… sauf si le fichier est déjà entièrement
    //    sur le disque (film déjà vu / gardé) : la lecture démarre alors tout de suite.
    let taille = handle.with_metadata(|m| m.file_infos.get(index).map(|f| f.len)).ok().flatten().unwrap_or(0);
    let deja_la = handle.stats().file_progress.get(index).copied().unwrap_or(0);
    if taille == 0 || deja_la < taille {
        precharger(&handle, index, canal, ATTENTE_SANS_PROGRES).await?;
    }

    Ok(Demarrage {
        url: url_guichet(handle.id(), index),
        nom: handle.name().unwrap_or_else(|| "Vidéo".into()),
    })
}
