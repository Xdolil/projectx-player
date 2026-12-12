// © 2026 Dolil — ProjectX Player (MIT)
//! Les arguments de ffmpeg et l'envoi du flux recompressé au lecteur.
use super::*;

/// Prépare un flux ffmpeg et renvoie l'URL que le lecteur doit ouvrir.
pub fn creer_url(source: &str, debut: f64, options: Options) -> String {
    let jeton = PROCHAIN_JETON.fetch_add(1, Ordering::SeqCst);
    taches().lock().unwrap().insert(jeton, Tache { source: source.to_string(), debut, options });
    format!("http://127.0.0.1:{}/t/{jeton}.ts", crate::serveur::port())
}

/// Arguments réseau communs à ffmpeg et ffprobe : identité du lecteur, en-têtes,
/// reconnexion automatique si la connexion coupe.
pub(crate) fn arguments_reseau(source: &str, entetes: &[(String, String)]) -> Vec<String> {
    if !source.starts_with("http") {
        return Vec::new();
    }
    let agent = entetes
        .iter()
        .find(|(n, _)| n.eq_ignore_ascii_case("user-agent"))
        .map_or(AGENT_PAR_DEFAUT.to_string(), |(_, v)| v.clone());
    let autres: String = entetes
        .iter()
        .filter(|(n, _)| !n.eq_ignore_ascii_case("user-agent"))
        .map(|(n, v)| format!("{n}: {v}\r\n"))
        .collect();
    let mut a = vec!["-user_agent".to_string(), agent];
    if !autres.is_empty() {
        a.extend(["-headers".to_string(), autres]);
    }
    a.extend(["-reconnect", "1", "-reconnect_streamed", "1", "-reconnect_delay_max", "5"].map(String::from));
    a
}

/// Les arguments de ffmpeg pour une tâche.
pub(crate) fn arguments(t: &Tache) -> Vec<String> {
    let mut a: Vec<String> = vec!["-hide_banner".into(), "-loglevel".into(), "error".into()];
    a.extend(arguments_reseau(&t.source, &t.options.entetes));
    // -ss AVANT -i = saut rapide. Inutile au début (et gênant pour les directs).
    if t.debut > 0.0 {
        a.extend(["-ss".into(), format!("{:.3}", t.debut)]);
    }
    a.extend(["-i".into(), t.source.clone()]);

    // Sortie 1 : la vidéo + l'audio choisi, en MPEG-TS sur la sortie standard.
    // Les "?" rendent les pistes facultatives : une radio n'a pas de vidéo.
    // DASH (.mpd) : la 1re piste n'est pas la meilleure ; sans « -map », ffmpeg choisit
    // tout seul la meilleure vidéo et le meilleur son (sauf si on a choisi une langue).
    let dash = t.source.to_lowercase().contains(".mpd");
    if !(dash && t.options.audio.is_none()) {
        a.extend(["-map".into(), "0:v:0?".into(), "-map".into(), format!("0:a:{}?", t.options.audio.unwrap_or(0))]);
    }
    match t.options.hauteur {
        Some(h) => a.extend(
            ["-vf".into(), format!("scale=-2:min({h}\\,ih)"), "-c:v".into(), "libx264".into(), "-preset".into(), "veryfast".into(),
             "-crf".into(), "23".into(), "-pix_fmt".into(), "yuv420p".into()],
        ),
        None => a.extend(["-c:v".into(), "copy".into()]),
    }
    // aresample=async : le son reste calé (et présent) même si la source a des trous ;
    // avoid_negative_ts : pas d'horodatage négatif après un saut (sinon le son peut disparaître).
    a.extend(["-af", "aresample=async=1:first_pts=0", "-c:a", "aac", "-b:a", "160k", "-ac", "2"].map(String::from));
    a.extend(["-avoid_negative_ts", "make_zero", "-muxdelay", "0", "-f", "mpegts", "pipe:1"].map(String::from));

    // Sortie 2 (facultative) : les sous-titres intégrés, en WebVTT dans un fichier.
    if let Some((index, fichier)) = &t.options.sous_titre {
        a.extend(["-map".into(), format!("0:s:{index}"), "-c:s".into(), "webvtt".into(), "-flush_packets".into(), "1".into(), "-y".into()]);
        a.push(fichier.to_string_lossy().into_owned());
    }
    a
}

/// Envoie au lecteur la vidéo préparée par ffmpeg pour ce jeton (voir serveur.rs).
pub async fn servir_flux(mut connexion: TcpStream, jeton: u64) -> anyhow::Result<()> {
    let jeton = Some(jeton);
    let Some(tache) = jeton.and_then(|j| taches().lock().unwrap().get(&j).cloned()) else {
        connexion.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\n\r\n").await?;
        return Ok(());
    };

    // 2) Lancer ffmpeg.
    let mut ffmpeg = commande("ffmpeg")
        .args(arguments(&tache))
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true) // si le lecteur se déconnecte, ffmpeg s'arrête
        .spawn()?;
    let mut sortie = ffmpeg.stdout.take().expect("sortie ffmpeg");

    // On garde les messages d'erreur de ffmpeg pour les montrer si ça rate.
    if let (Some(mut stderr), Some(jeton)) = (ffmpeg.stderr.take(), jeton) {
        tokio::spawn(async move {
            let mut texte = String::new();
            let _ = stderr.read_to_string(&mut texte).await;
            let derniere = texte.lines().rev().find(|l| !l.trim().is_empty()).unwrap_or("").trim().to_string();
            if !derniere.is_empty() {
                erreurs().lock().unwrap().insert(jeton, derniere);
            }
        });
    }

    // 3) Envoyer la vidéo au fur et à mesure qu'elle sort de ffmpeg.
    connexion
        .write_all(b"HTTP/1.1 200 OK\r\nContent-Type: video/mp2t\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n")
        .await?;
    let _ = tokio::io::copy(&mut sortie, &mut connexion).await;
    let _ = ffmpeg.kill().await;
    Ok(())
}
