// © 2026 Dolil — ProjectX Player (MIT)
//! La clé TMDB officielle, cachée dans le programme par build.rs.
//! Elle n'existe en clair qu'en mémoire, le temps d'un appel à TMDB,
//! et n'est JAMAIS envoyée à l'interface.
include!(concat!(env!("OUT_DIR"), "/tmdb_cle.rs"));

/// Reconstitue la clé officielle (None si l'app a été compilée sans clé).
pub(crate) fn cle_officielle() -> Option<String> {
    // Lecture « volatile » : le compilateur ne peut pas faire le calcul à l'avance
    // (sinon, en mode release, il rangerait la clé EN CLAIR dans le .exe).
    // SAFETY : on lit deux tableaux statiques valides, de même taille.
    let (chiffre, masque) = unsafe { (std::ptr::read_volatile(&CHIFFRE), std::ptr::read_volatile(&MASQUE)) };
    let octets: Vec<u8> = chiffre.iter().zip(masque.iter()).map(|(c, m)| c ^ m).collect();
    String::from_utf8(octets).ok().filter(|c| !c.is_empty())
}
