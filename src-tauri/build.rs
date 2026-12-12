// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  build.rs : lancé par Cargo AVANT de compiler l'app.
//
//  Il cache la clé TMDB officielle dans le programme :
//   - la clé vient de la variable PROJECTX_TMDB_CLE ou du fichier
//     secrets/tmdb.cle (ignoré par Git : elle n'est jamais publiée) ;
//   - elle est mélangée (XOR) avec un masque tiré au hasard à CHAQUE
//     compilation : elle n'apparaît jamais en clair dans le .exe ;
//   - l'app la reconstitue seulement en mémoire, au moment d'appeler TMDB.
// =====================================================================
use std::collections::hash_map::RandomState;
use std::hash::{BuildHasher, Hasher};

fn main() {
    println!("cargo:rerun-if-env-changed=PROJECTX_TMDB_CLE");
    println!("cargo:rerun-if-changed=secrets/tmdb.cle");
    let cle = std::env::var("PROJECTX_TMDB_CLE")
        .ok()
        .or_else(|| std::fs::read_to_string("secrets/tmdb.cle").ok())
        .map(|c| c.trim().to_string())
        .unwrap_or_default();

    // Un masque aléatoire (RandomState est tiré au hasard par le système).
    let masque: Vec<u8> = (0..cle.len())
        .map(|i| {
            let mut h = RandomState::new().build_hasher();
            h.write_usize(i);
            h.finish() as u8
        })
        .collect();
    let chiffre: Vec<u8> = cle.bytes().zip(&masque).map(|(o, m)| o ^ m).collect();
    let code = format!("static MASQUE: [u8; {n}] = {masque:?};\nstatic CHIFFRE: [u8; {n}] = {chiffre:?};\n", n = cle.len());
    let sortie = std::path::Path::new(&std::env::var("OUT_DIR").unwrap()).join("tmdb_cle.rs");
    std::fs::write(sortie, code).unwrap();

    tauri_build::build()
}
