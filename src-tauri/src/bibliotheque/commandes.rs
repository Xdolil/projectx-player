// © 2026 Dolil — ProjectX Player (MIT)
//! Ce que l'interface peut demander à la bibliothèque automatique.
use super::*;

/// Un film de la liste, avec l'adresse à lire quand il est prêt.
#[derive(Serialize)]
pub struct SouhaitInfo {
    #[serde(flatten)]
    pub(crate) souhait: Souhait,
    pub(crate) url: Option<String>,
    /// "torrent" (guichet librqbit) ou "fichier" (téléchargé en direct).
    pub(crate) mode: &'static str,
}

#[tauri::command]
pub fn biblio_liste(biblio: tauri::State<'_, EtatBibliotheque>, etat: tauri::State<'_, EtatTorrent>) -> Vec<SouhaitInfo> {
    biblio
        .copie()
        .into_iter()
        .map(|s| {
            let (url, mode) = match (&s.info_hash, s.index_fichier, &s.chemin) {
                (Some(hash), Some(index), _) => (trouver(&etat.session, hash).map(|h| torrent::url_guichet(h.id(), index)), "torrent"),
                (_, _, Some(chemin)) if s.statut == Statut::Pret => (Some(chemin.clone()), "fichier"),
                _ => (None, "torrent"),
            };
            SouhaitInfo { souhait: s, url, mode }
        })
        .collect()
}

/// Ajoute un film à la liste (s'il n'y est pas déjà) et réveille le robot.
#[tauri::command]
pub fn biblio_ajouter(
    id: String,
    titre: String,
    annee: Option<String>,
    affiche: Option<String>,
    biblio: tauri::State<'_, EtatBibliotheque>,
) {
    {
        let mut liste = biblio.souhaits.lock().unwrap();
        if liste.iter().any(|s| s.id == id) {
            return;
        }
        liste.push(Souhait {
            id,
            titre,
            annee,
            affiche,
            statut: Statut::Attente,
            info_hash: None,
            index_fichier: None,
            source: None,
            url_http: None,
            chemin: None,
            taille: 0,
            message: None,
            essais: 0,
            prochain_essai: 0,
            progression: 0.0,
            vitesse_mbps: 0.0,
        });
    }
    biblio.sauvegarder();
    biblio.reveil.notify_one();
}

/// Retire un film de la liste ET supprime son fichier du disque.
#[tauri::command]
pub async fn biblio_supprimer(
    id: String,
    biblio: tauri::State<'_, EtatBibliotheque>,
    etat: tauri::State<'_, EtatTorrent>,
) -> Result<(), String> {
    let retire = {
        let mut liste = biblio.souhaits.lock().unwrap();
        let position = liste.iter().position(|s| s.id == id);
        position.map(|i| liste.remove(i))
    };
    biblio.sauvegarder();
    let (hash, chemin) = retire.map_or((None, None), |s| (s.info_hash, s.chemin));
    if let Some(chemin) = chemin {
        // Le téléchargement s'arrête dans la seconde : on attend qu'il lâche le fichier.
        tokio::time::sleep(Duration::from_millis(1500)).await;
        let _ = tokio::fs::remove_file(chemin).await;
    }
    if let Some(hash) = hash {
        etat.gardes.lock().unwrap().remove(&hash);
        etat.sauvegarder();
        if let Some(h) = trouver(&etat.session, &hash) {
            etat.session.delete(h.id().into(), true).await.map_err(|e| e.to_string())?;
        }
    }
    biblio.reveil.notify_one();
    Ok(())
}

/// Recommence la recherche d'un film « introuvable ».
#[tauri::command]
pub fn biblio_relancer(id: String, biblio: tauri::State<'_, EtatBibliotheque>) {
    biblio.modifier(&id, |s| {
        (s.statut, s.essais, s.prochain_essai, s.message) = (Statut::Attente, 0, 0, None);
    });
    biblio.reveil.notify_one();
}

/// Le débit maximum des téléchargements de la bibliothèque (Mo/s, 0 = sans limite).
#[tauri::command]
pub fn biblio_limite(biblio: tauri::State<'_, EtatBibliotheque>) -> u32 {
    biblio.limite_mo.load(Ordering::Relaxed)
}

/// Change le débit maximum (il compte pour les prochains films lancés).
#[tauri::command]
pub fn biblio_regler_limite(mega_octets: u32, biblio: tauri::State<'_, EtatBibliotheque>) {
    biblio.limite_mo.store(mega_octets, Ordering::Relaxed);
    biblio.sauvegarder();
}
