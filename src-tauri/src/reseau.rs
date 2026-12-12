// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  reseau.rs : mesurer la vitesse de la connexion Internet
//
//  On télécharge un fichier de test (serveur public de Cloudflare) pendant
//  quelques secondes et on mesure combien de mégaoctets arrivent par
//  seconde. Le résultat sert au "mode connexion lente" : ProjectX Player
//  choisit alors les sources assez légères pour ta connexion.
// =====================================================================
use std::time::{Duration, Instant};

const FICHIER_TEST: &str = "https://speed.cloudflare.com/__down?bytes=25000000";

/// Renvoie la vitesse de téléchargement en Mo/s (mégaoctets par seconde).
#[tauri::command]
pub async fn tester_connexion() -> Result<f64, String> {
    let client = reqwest::Client::builder()
        .user_agent("ProjectXPlayer/0.1 (projet etudiant)")
        .timeout(Duration::from_secs(20))
        // HTTP/1.1 : en HTTP/2, la petite fenêtre de réception par défaut
        // limite le débit et fausse la mesure.
        .http1_only()
        .build()
        .map_err(|e| e.to_string())?;
    let mut reponse = client.get(FICHIER_TEST).send().await.map_err(|e| format!("Test impossible : {e:?}"))?;

    let debut = Instant::now();
    let mut recu: u64 = 0;
    // On mesure au plus 6 secondes (ou jusqu'à la fin du fichier).
    while debut.elapsed() < Duration::from_secs(6) {
        match tokio::time::timeout(Duration::from_secs(6), reponse.chunk()).await {
            Ok(Ok(Some(morceau))) => recu += morceau.len() as u64,
            _ => break,
        }
    }
    let secondes = debut.elapsed().as_secs_f64().max(0.1);
    Ok(recu as f64 / 1_000_000.0 / secondes)
}

#[cfg(test)]
mod tests {
    #[tokio::test]
    #[ignore]
    async fn mesure_la_connexion() {
        let vitesse = super::tester_connexion().await.unwrap();
        println!("connexion : {vitesse:.1} Mo/s");
        assert!(vitesse > 0.0);
    }
}
