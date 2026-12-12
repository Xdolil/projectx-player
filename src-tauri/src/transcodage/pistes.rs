// © 2026 Dolil — ProjectX Player (MIT)
//! ffprobe : lire la liste des pistes (vidéo, audio, sous-titres).
use super::*;

#[derive(Serialize, Clone, Debug)]
pub struct Piste {
    /// Numéro parmi les pistes du même genre (0 = première piste audio…)
    pub index: usize,
    pub langue: Option<String>,
    pub titre: Option<String>,
    pub codec: String,
    pub canaux: Option<u64>,
    /// Sous-titres en texte (SRT, ASS…) : on sait les afficher. Les sous-titres
    /// en images (PGS des Blu-ray) ne peuvent pas être convertis en texte.
    pub texte: bool,
    pub defaut: bool,
}

#[derive(Serialize, Clone, Default, Debug)]
pub struct Pistes {
    pub audios: Vec<Piste>,
    pub sous_titres: Vec<Piste>,
    pub hauteur: Option<u64>,
    pub duree: Option<f64>,
    pub debit_kbps: Option<u64>,
}

pub(crate) const CODECS_TEXTE: [&str; 6] = ["subrip", "ass", "ssa", "webvtt", "mov_text", "text"];

pub async fn analyser_pistes(source: &str, entetes: &[(String, String)]) -> Option<Pistes> {
    let sortie = tokio::time::timeout(
        Duration::from_secs(25),
        commande("ffprobe")
            .args(arguments_reseau(source, entetes))
            .args(["-v", "error", "-show_entries"])
            .arg("stream=codec_type,codec_name,channels,height:stream_tags=language,title:stream_disposition=default:format=duration,bit_rate")
            .args(["-of", "json", source])
            .output(),
    )
    .await
    .ok()?
    .ok()?;
    let json: Value = serde_json::from_slice(&sortie.stdout).ok()?;
    let mut pistes = Pistes {
        duree: json["format"]["duration"].as_str().and_then(|d| d.parse().ok()),
        debit_kbps: json["format"]["bit_rate"].as_str().and_then(|d| d.parse::<u64>().ok()).map(|b| b / 1000),
        ..Default::default()
    };
    for flux in json["streams"].as_array()? {
        let texte = |cle: &str| flux["tags"][cle].as_str().map(String::from);
        let codec = flux["codec_name"].as_str().unwrap_or("?").to_string();
        let defaut = flux["disposition"]["default"].as_u64() == Some(1);
        match flux["codec_type"].as_str() {
            Some("video") if pistes.hauteur.is_none() => pistes.hauteur = flux["height"].as_u64(),
            Some("audio") => pistes.audios.push(Piste {
                index: pistes.audios.len(),
                langue: texte("language"),
                titre: texte("title"),
                canaux: flux["channels"].as_u64(),
                texte: false,
                defaut,
                codec,
            }),
            Some("subtitle") => pistes.sous_titres.push(Piste {
                index: pistes.sous_titres.len(),
                langue: texte("language"),
                titre: texte("title"),
                canaux: None,
                texte: CODECS_TEXTE.contains(&codec.as_str()),
                defaut,
                codec,
            }),
            _ => {}
        }
    }
    Some(pistes)
}
