// © 2026 Dolil — ProjectX Player (MIT)
use super::*;

#[test]
fn la_cle_officielle_est_integree() {
    let cle = cle_officielle().expect("compiler avec secrets/tmdb.cle ou PROJECTX_TMDB_CLE");
    assert!(cle.len() == 32 || cle.starts_with("eyJ"), "format de clé TMDB");
}

/// Vrai appel à TMDB avec la clé intégrée.
#[tokio::test]
#[ignore]
async fn tmdb_accepte_la_cle_officielle() {
    let cle = cle_officielle().unwrap();
    let reponse = appeler(&cle, "/configuration", &[]).await;
    assert!(reponse.is_ok(), "TMDB doit accepter la clé : {:?}", reponse.err());
}
