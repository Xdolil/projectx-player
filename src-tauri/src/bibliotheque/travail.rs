// © 2026 Dolil — ProjectX Player (MIT)
//! Le robot de la bibliothèque : il tourne en fond, se réveille toutes les 5 s
//! (ou quand on l'appelle), suit les téléchargements et lance le suivant.
use super::*;

/// La boucle du robot (lancée une seule fois, au démarrage de l'app).
pub async fn travailler(app: AppHandle) {
    loop {
        let biblio = app.state::<EtatBibliotheque>();
        tokio::select! {
            _ = tokio::time::sleep(Duration::from_secs(5)) => {}
            _ = biblio.reveil.notified() => {}
        }
        suivre(&app).await;
        suivre_http(&app, en_lecture(&app).is_some());
        if let Some(id) = prochain(&app) {
            biblio.modifier(&id, |s| s.statut = Statut::Recherche);
            // La recherche peut durer (jusqu'à 3 min) : on la fait à côté pour que le
            // robot continue de surveiller la lecture pendant ce temps.
            let app = app.clone();
            tauri::async_runtime::spawn(async move { chercher_et_lancer(&app, id).await });
        }
    }
}

/// Le numéro du torrent que le lecteur est en train de lire (Some(None) = autre chose
/// qu'un torrent ; None = rien en lecture).
fn en_lecture(app: &AppHandle) -> Option<Option<usize>> {
    let video = app.state::<EtatVideo>();
    let lecture = video.lecture.lock().unwrap();
    lecture.as_ref().map(|l| torrent::id_dans_url(&l.source))
}

/// Met à jour la progression, et pause / relance selon ce que fait le lecteur.
async fn suivre(app: &AppHandle) {
    let (biblio, etat) = (app.state::<EtatBibliotheque>(), app.state::<EtatTorrent>());
    let lecture = en_lecture(app);
    for s in biblio.copie().into_iter().filter(|s| matches!(s.statut, Statut::Telechargement | Statut::Pret)) {
        if s.url_http.is_some() {
            continue; // téléchargement direct : suivi par http.rs
        }
        let Some(h) = s.info_hash.as_deref().and_then(|hash| trouver(&etat.session, hash)) else {
            // Supprimé à la main dans la liste des torrents : on le retélécharge.
            biblio.modifier(&s.id, |s| (s.statut, s.info_hash) = (Statut::Attente, None));
            continue;
        };
        let index = s.index_fichier.unwrap_or(0);
        let total = h.with_metadata(|m| m.file_infos.get(index).map(|f| f.len)).ok().flatten().unwrap_or(0);
        let fait = h.stats().file_progress.get(index).copied().unwrap_or(0);
        let fini = total > 0 && fait >= total;
        let regarde = lecture == Some(Some(h.id()));
        // En pause : pendant que tu regardes autre chose, ou une fois fini (sinon il
        // continuerait d'envoyer le film aux autres et prendrait ta connexion).
        let pause = !regarde && (fini || lecture.is_some());
        if pause && !h.is_paused() {
            let _ = etat.session.pause(&h).await;
        } else if !pause && h.is_paused() {
            let _ = etat.session.unpause(&h).await;
        }
        let (_, vitesse) = torrent::nombre_pairs(&h);
        biblio.modifier(&s.id, |s| {
            s.statut = if fini { Statut::Pret } else { Statut::Telechargement };
            s.progression = if total > 0 { fait as f64 * 100.0 / total as f64 } else { 0.0 };
            s.vitesse_mbps = if pause { 0.0 } else { vitesse };
            s.message = (!fini && lecture.is_some() && !regarde).then(|| "⏸ en pause pendant la lecture".into());
        });
    }
}

/// Le prochain film à chercher, s'il y a de la place (et si personne ne regarde rien).
fn prochain(app: &AppHandle) -> Option<String> {
    if en_lecture(app).is_some() {
        return None;
    }
    let liste = app.state::<EtatBibliotheque>().copie();
    let actifs = liste.iter().filter(|s| matches!(s.statut, Statut::Recherche | Statut::Telechargement)).count();
    if actifs >= MAX_ACTIFS {
        return None;
    }
    let t = maintenant();
    liste.into_iter().find(|s| s.statut == Statut::Attente && s.prochain_essai <= t).map(|s| s.id)
}

/// Cherche les sources du film dans les addons, et lance la meilleure.
async fn chercher_et_lancer(app: &AppHandle, id: String) {
    let biblio = app.state::<EtatBibliotheque>();
    let Some(s) = biblio.copie().into_iter().find(|s| s.id == id) else { return };
    let flux = stremio::flux_stremio("movie".into(), id.clone(), Some(s.titre.clone()), s.annee.clone(), app.state::<EtatStremio>())
        .await
        .unwrap_or_default();
    // Internet Archive (gratuit et légal) d'abord, puis les torrents les plus partagés.
    let mut candidats: Vec<Flux> = flux.into_iter().filter(|f| f.genre == "archive" || f.genre == "torrent").collect();
    candidats.sort_by_key(|f| (f.genre != "archive", std::cmp::Reverse(seeders(f))));
    let aucun = candidats.is_empty();
    let mut erreur = String::from("Aucune source téléchargeable dans tes addons");
    for f in candidats.iter().take(3) {
        if f.genre == "archive" {
            // Internet Archive : téléchargement direct (ses torrents comptent sur des « web seeds »).
            match preparer_http(f, &biblio.dossier, &id).await {
                Ok((url, chemin, taille)) => {
                    return biblio.modifier(&id, |s| {
                        (s.statut, s.url_http, s.chemin, s.taille) = (Statut::Telechargement, Some(url), Some(chemin), taille);
                        (s.source, s.message, s.essais) = (Some(f.nom.clone()), None, 0);
                    });
                }
                Err(e) => erreur = e,
            }
            continue;
        }
        match lancer(&app.state::<EtatTorrent>(), f, biblio.limite_mo.load(Ordering::Relaxed)).await {
            Ok((hash, index)) => {
                return biblio.modifier(&id, |s| {
                    (s.statut, s.info_hash, s.index_fichier) = (Statut::Telechargement, Some(hash), Some(index));
                    (s.source, s.message, s.essais) = (Some(f.nom.clone()), None, 0);
                });
            }
            Err(e) => erreur = e,
        }
    }
    biblio.modifier(&id, |s| {
        s.essais += 1;
        s.message = Some(erreur);
        // Plus de chance plus tard (de nouveaux pairs arrivent) : on réessaie dans 10, 20 min…
        s.prochain_essai = maintenant() + 600 * s.essais as u64;
        s.statut = if aucun || s.essais >= ESSAIS_MAX { Statut::Introuvable } else { Statut::Attente };
    });
}
