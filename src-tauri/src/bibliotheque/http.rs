// © 2026 Dolil — ProjectX Player (MIT)
//! Téléchargement direct (Internet Archive) : repris là où il s'était arrêté
//! (en-tête HTTP « Range »), bridé au débit choisi, et arrêté pendant la lecture.
use super::*;
use tokio::io::AsyncWriteExt;

/// Lance (ou arrête) les téléchargements directs selon ce que fait le lecteur.
pub(crate) fn suivre_http(app: &AppHandle, lecture: bool) {
    let biblio = app.state::<EtatBibliotheque>();
    biblio.pause_http.store(lecture, Ordering::Relaxed);
    for s in biblio.copie() {
        if s.statut != Statut::Telechargement || s.url_http.is_none() {
            continue;
        }
        if lecture {
            let message = Some("⏸ en pause pendant la lecture".to_string());
            biblio.modifier(&s.id, |s| (s.message, s.vitesse_mbps) = (message, 0.0));
            continue;
        }
        // Pas déjà en cours ? On le (re)lance à côté.
        if biblio.http_actifs.lock().unwrap().insert(s.id.clone()) {
            let (app, id) = (app.clone(), s.id);
            tauri::async_runtime::spawn(async move { telecharger(app, id).await });
        }
    }
}

async fn telecharger(app: AppHandle, id: String) {
    let biblio = app.state::<EtatBibliotheque>();
    let resultat = boucle(&biblio, &id).await;
    biblio.http_actifs.lock().unwrap().remove(&id);
    match resultat {
        Ok(true) => biblio.modifier(&id, |s| (s.statut, s.progression, s.vitesse_mbps, s.message) = (Statut::Pret, 100.0, 0.0, None)),
        Ok(false) => {} // en pause, ou retiré de la liste
        Err(e) => biblio.modifier(&id, |s| {
            s.essais += 1;
            s.message = Some(e);
            if s.essais >= ESSAIS_MAX {
                s.statut = Statut::Introuvable;
            }
        }),
    }
}

/// Renvoie Ok(true) quand le fichier est complet, Ok(false) s'il faut s'arrêter.
pub(crate) async fn boucle(biblio: &EtatBibliotheque, id: &str) -> Result<bool, String> {
    let Some(s) = biblio.copie().into_iter().find(|s| s.id == id) else { return Ok(false) };
    let (Some(url), Some(chemin)) = (s.url_http, s.chemin) else { return Err("Source incomplète".into()) };
    if let Some(dossier) = std::path::Path::new(&chemin).parent() {
        tokio::fs::create_dir_all(dossier).await.map_err(|e| e.to_string())?;
    }
    let deja = tokio::fs::metadata(&chemin).await.map_or(0, |m| m.len());
    if s.taille > 0 && deja >= s.taille {
        return Ok(true);
    }
    let mut reponse = crate::scraper::client()
        .get(&url)
        .header(reqwest::header::RANGE, format!("bytes={deja}-"))
        .send()
        .await
        .map_err(|e| format!("Archive.org ne répond pas : {e}"))?;
    let statut = reponse.status();
    if statut == reqwest::StatusCode::RANGE_NOT_SATISFIABLE {
        return Ok(true); // déjà tout là
    }
    if !statut.is_success() {
        return Err(format!("Archive.org a répondu {statut}"));
    }
    // 206 = le serveur reprend où on en était ; 200 = il renvoie tout, on recommence.
    let reprise = statut == reqwest::StatusCode::PARTIAL_CONTENT;
    let mut fait = if reprise { deja } else { 0 };
    let total = fait + reponse.content_length().unwrap_or(0);
    let mut options = tokio::fs::OpenOptions::new();
    options.create(true);
    if reprise {
        options.append(true);
    } else {
        options.write(true).truncate(true);
    }
    let mut fichier = options.open(&chemin).await.map_err(|e| e.to_string())?;
    let debut = std::time::Instant::now();
    let (mut recus, mut dernier) = (0u64, debut);
    while let Some(morceau) = reponse.chunk().await.map_err(|e| format!("Coupure : {e}"))? {
        fichier.write_all(&morceau).await.map_err(|e| e.to_string())?;
        fait += morceau.len() as u64;
        recus += morceau.len() as u64;
        // Le bridage : si on va plus vite que la limite, on attend un peu.
        let limite = biblio.limite_mo.load(Ordering::Relaxed) as f64 * 1024.0 * 1024.0;
        if limite > 0.0
            && let Some(avance) = Duration::from_secs_f64(recus as f64 / limite).checked_sub(debut.elapsed())
        {
            tokio::time::sleep(avance).await;
        }
        if dernier.elapsed() >= Duration::from_secs(1) {
            dernier = std::time::Instant::now();
            let retire = !biblio.souhaits.lock().unwrap().iter().any(|s| s.id == id);
            if retire || biblio.pause_http.load(Ordering::Relaxed) {
                let _ = fichier.flush().await;
                return Ok(false);
            }
            let vitesse = recus as f64 / debut.elapsed().as_secs_f64() / 1024.0 / 1024.0;
            let progression = if total > 0 { fait as f64 * 100.0 / total as f64 } else { 0.0 };
            biblio.modifier(id, |s| (s.taille, s.progression, s.vitesse_mbps, s.message) = (total, progression, vitesse, None));
        }
    }
    fichier.flush().await.map_err(|e| e.to_string())?;
    Ok(total == 0 || fait >= total)
}
