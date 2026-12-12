// © 2026 Dolil — ProjectX Player (MIT)
//! Le moteur librqbit, le guichet de streaming et la lecture des liens.
use super::*;

/// Trackers publics ajoutés à TOUS les torrents. Beaucoup de sources d'addons
/// n'ont qu'un "info hash" sans tracker : sans cette liste, seul le DHT (lent)
/// pourrait trouver des pairs.
pub const TRACKERS_PUBLICS: [&str; 12] = [
    "udp://tracker.opentrackr.org:1337/announce",
    "udp://open.demonii.com:1337/announce",
    "udp://open.stealth.si:80/announce",
    "udp://tracker.torrent.eu.org:451/announce",
    "udp://exodus.desync.com:6969/announce",
    "udp://explodie.org:6969/announce",
    "udp://tracker.openbittorrent.com:6969/announce",
    "udp://tracker.dler.org:6969/announce",
    "udp://opentracker.io:6969/announce",
    "udp://tracker.tiny-vps.com:6969/announce",
    "udp://tracker.theoks.net:6969/announce",
    "https://tracker.tamersunion.org:443/announce",
];


pub fn trackers_publics() -> HashSet<reqwest::Url> {
    TRACKERS_PUBLICS.iter().filter_map(|t| reqwest::Url::parse(t).ok()).collect()
}

pub async fn lancer_moteur_torrent(dossier: PathBuf) -> anyhow::Result<Arc<Session>> {
    let options = || SessionOptions {
        trackers: trackers_publics(),
        // L'usine note ses torrents dans un fichier : ils reviennent au prochain lancement.
        persistence: Some(SessionPersistenceConfig::Json { folder: None }),
        // Et elle se souvient des morceaux déjà vérifiés (redémarrage instantané).
        fastresume: true,
        // On accepte les connexions entrantes des autres pairs (plus rapide),
        // et on demande à la box Internet d'ouvrir le port toute seule (UPnP).
        listen: Some(ListenerOptions {
            enable_upnp_port_forwarding: true,
            ..Default::default()
        }),
        ..Default::default()
    };

    // Le DHT (l'annuaire des pairs) garde un port fixe. Si l'app est lancée deux
    // fois, ce port est déjà pris : au lieu de planter, on utilise un DHT temporaire.
    let session = match Session::new_with_opts(dossier.clone(), options()).await {
        Ok(session) => session,
        Err(erreur) => {
            eprintln!("Démarrage normal impossible ({erreur:#}), DHT temporaire.");
            let secours = SessionOptions {
                dht: Some(DhtSessionConfig {
                    persistence: None,
                    ..Default::default()
                }),
                ..options()
            };
            Session::new_with_opts(dossier, secours).await?
        }
    };

    // Le guichet HTTP, sur le port 3030… ou sur un port libre si 3030 est pris.
    let api = Api::new(session.clone(), None, None);
    // ⚠ librqbit ouvre ses ports en mode « partageable » (SO_REUSEADDR) : sous Windows,
    // une 2e copie de l'app pouvait AUSSI écouter sur 3030, et le lecteur demandait le
    // film au mauvais guichet (404 → « CHARGEMENT… » sans fin). On vérifie donc d'abord
    // avec un socket standard, NON partageable : s'il échoue, 3030 est déjà pris.
    let libre = std::net::TcpListener::bind("127.0.0.1:3030").is_ok();
    let adresse = if libre { "127.0.0.1:3030" } else { "127.0.0.1:0" };
    let porte = TcpListener::bind_tcp(adresse.parse()?, BindOpts::default())?;
    let _ = PORT_GUICHET.set(porte.bind_addr().port());
    tauri::async_runtime::spawn(HttpApi::new(api, None).make_http_api_and_run(porte, None));

    Ok(session)
}

/// Une vieille adresse du guichet (notée dans l'historique) pointe vers le port
/// d'AVANT : on la remet sur le port d'aujourd'hui.
pub fn reparer_url_guichet(url: &str) -> String {
    let port = PORT_GUICHET.get().copied().unwrap_or(3030);
    match url.strip_prefix("http://127.0.0.1:").and_then(|r| r.split_once('/')) {
        Some((_, reste)) if reste.starts_with("torrents/") => format!("http://127.0.0.1:{port}/{reste}"),
        _ => url.to_string(),
    }
}

pub fn url_guichet(id: usize, index_fichier: usize) -> String {
    let port = PORT_GUICHET.get().copied().unwrap_or(3030);
    format!("http://127.0.0.1:{port}/torrents/{id}/stream/{index_fichier}")
}

/// Transforme un texte (magnet, hash, URL, chemin de fichier) en torrent à ajouter.
pub(crate) fn analyser_source(source: &str) -> Result<AddTorrent<'static>, String> {
    let source = source.trim().trim_matches('"');
    let minuscule = source.to_lowercase();

    if minuscule.starts_with("magnet:") || minuscule.starts_with("http://") || minuscule.starts_with("https://") {
        return Ok(AddTorrent::from_url(source.to_string()));
    }
    // Un "info hash" tout seul : 40 caractères hexadécimaux (ou 32 en base32).
    let est_hash = (source.len() == 40 && source.chars().all(|c| c.is_ascii_hexdigit()))
        || (source.len() == 32 && source.chars().all(|c| c.is_ascii_alphanumeric()));
    if est_hash {
        return Ok(AddTorrent::from_url(format!("magnet:?xt=urn:btih:{source}")));
    }
    // Un fichier .torrent sur le disque.
    if minuscule.ends_with(".torrent") && Path::new(source).is_file() {
        let octets = std::fs::read(source).map_err(|e| format!("Impossible de lire le fichier : {e}"))?;
        return Ok(AddTorrent::from_bytes(octets));
    }
    Err("Je ne reconnais pas ce lien : colle un lien magnet, un lien .torrent ou un info hash.".into())
}

/// Fabrique un lien magnet à partir d'un info hash et d'une liste de trackers.
pub fn magnet_depuis_hash(info_hash: &str, nom: &str, trackers: &[String]) -> String {
    let mut magnet = format!("magnet:?xt=urn:btih:{info_hash}");
    if !nom.is_empty() {
        magnet.push_str(&format!("&dn={}", encoder_url(nom)));
    }
    for tracker in trackers {
        magnet.push_str(&format!("&tr={}", encoder_url(tracker)));
    }
    magnet
}

/// Encode un texte pour qu'il passe dans une URL (comme `encodeURIComponent` en JS).
pub fn encoder_url(texte: &str) -> String {
    texte
        .bytes()
        .map(|o| match o {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => (o as char).to_string(),
            _ => format!("%{o:02X}"),
        })
        .collect()
}
