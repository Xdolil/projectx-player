// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  source.rs : préparer une source avant de l'ouvrir
//
//  Une adresse peut cacher bien des choses, surtout pour les chaînes IPTV :
//   - des en-têtes à envoyer, écrits à la façon de Kodi/VLC :
//       http://serveur/chaine.ts|User-Agent=VLC&Referer=http://site
//   - des redirections vers le vrai serveur ;
//   - une playlist HLS (#EXTM3U) derrière une adresse sans « .m3u8 ».
//  On regarde donc les premiers octets AVANT d'ouvrir, pour choisir la
//  bonne façon de lire (directement, ou via ffmpeg).
// =====================================================================
use std::time::Duration;

use alhazen_core::Source;

use crate::transcodage::AGENT_PAR_DEFAUT;

/// Une source prête à être ouverte.
pub struct SourcePreparee {
    /// L'adresse finale (après redirections), pour ffmpeg / ffprobe.
    pub url: String,
    /// Ce que le lecteur alhazen doit ouvrir en lecture directe.
    pub source: Option<Source>,
    /// En-têtes HTTP à envoyer (User-Agent, Referer…).
    pub entetes: Vec<(String, String)>,
    /// La lecture directe a-t-elle une chance ? (alhazen ne sait pas envoyer
    /// d'en-têtes : s'il en faut, on passe directement par ffmpeg)
    pub direct_possible: bool,
}

/// "url|User-Agent=x&Referer=y" → ("url", [("User-Agent","x"), ("Referer","y")])
pub fn separer_entetes(brut: &str) -> (String, Vec<(String, String)>) {
    let brut = brut.trim();
    let Some((url, suite)) = brut.split_once('|') else { return (brut.to_string(), Vec::new()) };
    let entetes = suite
        .split('&')
        .filter_map(|paire| {
            let (nom, valeur) = paire.split_once('=')?;
            let valeur = valeur.replace("%20", " ");
            (!nom.trim().is_empty()).then(|| (nom.trim().to_string(), valeur.trim().to_string()))
        })
        .collect();
    (url.trim().to_string(), entetes)
}

/// Regarde la source et décide comment la lire.
pub async fn preparer(brut: &str) -> SourcePreparee {
    let (url, entetes) = separer_entetes(brut);
    let minuscule = url.to_lowercase();

    // Fichier local : une playlist .m3u8 locale passe par ffmpeg, le reste en direct.
    if !minuscule.starts_with("http") {
        let est_playlist = minuscule.ends_with(".m3u8") || minuscule.ends_with(".m3u");
        return SourcePreparee {
            source: if est_playlist { None } else { Source::parse(&url).ok() },
            direct_possible: !est_playlist,
            url,
            entetes,
        };
    }

    // Notre propre guichet torrent (127.0.0.1) : rien à vérifier (sauf le port, qui a pu changer).
    if minuscule.starts_with("http://127.0.0.1") {
        let url = crate::torrent::reparer_url_guichet(&url);
        return SourcePreparee { source: Source::parse(&url).ok(), direct_possible: true, url, entetes };
    }

    // On demande les premiers octets, avec l'identité de VLC et les en-têtes demandés.
    let agent = entetes
        .iter()
        .find(|(n, _)| n.eq_ignore_ascii_case("user-agent"))
        .map_or(AGENT_PAR_DEFAUT.to_string(), |(_, v)| v.clone());
    let client = reqwest::Client::builder().user_agent(agent).timeout(Duration::from_secs(10)).build();
    let mut finale = url.clone();
    let mut est_playlist = minuscule.contains(".m3u8");
    let mut joignable = false;
    // DASH (.mpd) : alhazen ne sait pas le lire, ffmpeg oui.
    let mut est_dash = minuscule.contains(".mpd");
    if let Ok(client) = client {
        let mut requete = client.get(&url).header("Range", "bytes=0-4095");
        for (nom, valeur) in entetes.iter().filter(|(n, _)| !n.eq_ignore_ascii_case("user-agent")) {
            requete = requete.header(nom.as_str(), valeur.as_str());
        }
        if let Ok(mut reponse) = requete.send().await {
            joignable = reponse.status().is_success();
            finale = reponse.url().to_string();
            let type_contenu = reponse
                .headers()
                .get("content-type")
                .and_then(|v| v.to_str().ok())
                .unwrap_or("")
                .to_lowercase();
            let debut = tokio::time::timeout(Duration::from_secs(8), reponse.chunk()).await.ok().and_then(|c| c.ok()).flatten();
            let debut_texte = debut.as_deref().map(String::from_utf8_lossy).unwrap_or_default();
            est_playlist |= type_contenu.contains("mpegurl") || debut_texte.trim_start().starts_with("#EXTM3U");
            est_dash |= type_contenu.contains("dash+xml") || debut_texte.contains("<MPD");
        }
    }

    let source = match reqwest::Url::parse(&finale) {
        Ok(u) if est_playlist => Some(Source::Adaptive(u)),
        Ok(u) => Some(Source::Http(u)),
        Err(_) => None,
    };
    SourcePreparee {
        source,
        // S'il faut des en-têtes, si le serveur a refusé notre demande, ou pour un flux
        // DASH, alhazen n'y arrivera pas : ffmpeg (avec l'identité de VLC) prend le relais.
        direct_possible: entetes.is_empty() && joignable && !est_dash,
        url: finale,
        entetes,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lit_les_entetes_facon_kodi() {
        let (url, e) = separer_entetes("http://a.b/c.ts|User-Agent=Mon%20Lecteur&Referer=http://site");
        assert_eq!(url, "http://a.b/c.ts");
        assert_eq!(e, vec![("User-Agent".into(), "Mon Lecteur".into()), ("Referer".into(), "http://site".into())]);
        assert_eq!(separer_entetes("http://x/y.m3u8").1.len(), 0);
    }
}
