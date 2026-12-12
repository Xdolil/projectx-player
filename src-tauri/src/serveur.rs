// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  serveur.rs : le mini serveur HTTP local de ProjectX Player
//
//  Deux adresses (seulement accessibles depuis ce PC, 127.0.0.1) :
//   /t/<jeton>.ts      → une vidéo préparée par ffmpeg (voir transcodage)
//   /image?apres=<n>   → la dernière image du lecteur (JPEG), pour l'interface
//
//  Pourquoi passer les images par HTTP ? Sous Windows, le canal Rust ↔
//  interface de Tauri est lent pour les données binaires (~200 ms pour
//  10 Mo, mesuré par l'équipe Tauri). Un fetch() sur 127.0.0.1 est bien
//  plus rapide, et il marche depuis un Worker : le dessin des images ne
//  bloque plus l'interface.
// =====================================================================
use std::sync::OnceLock;
use std::time::Duration;

use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};

use crate::{images, transcodage};

static PORT: OnceLock<u16> = OnceLock::new();

/// Le port du serveur (0 tant qu'il n'est pas démarré).
pub fn port() -> u16 {
    PORT.get().copied().unwrap_or(0)
}

/// Démarre le serveur (une seule fois, au lancement de l'app).
pub async fn lancer() -> anyhow::Result<()> {
    let ecoute = TcpListener::bind("127.0.0.1:0").await?;
    let _ = PORT.set(ecoute.local_addr()?.port());
    tokio::spawn(async move {
        while let Ok((connexion, _)) = ecoute.accept().await {
            let _ = connexion.set_nodelay(true); // pas d'attente pour les petits paquets
            tokio::spawn(async move {
                if let Err(e) = servir(connexion).await {
                    eprintln!("serveur : {e}");
                }
            });
        }
    });
    Ok(())
}

/// Lit la requête ("GET /chemin HTTP/1.1 …") et l'envoie au bon endroit.
async fn servir(mut connexion: TcpStream) -> anyhow::Result<()> {
    let mut requete = Vec::new();
    let mut tampon = [0u8; 2048];
    while !requete.windows(4).any(|w| w == b"\r\n\r\n") {
        let n = connexion.read(&mut tampon).await?;
        if n == 0 || requete.len() > 16 * 1024 {
            return Ok(());
        }
        requete.extend_from_slice(&tampon[..n]);
    }
    let requete = String::from_utf8_lossy(&requete);
    let chemin = requete.split_whitespace().nth(1).unwrap_or("").to_string();

    if let Some(jeton) = chemin.strip_prefix("/t/").and_then(|j| j.trim_end_matches(".ts").parse().ok()) {
        transcodage::servir_flux(connexion, jeton).await
    } else if let Some(apres) = chemin.strip_prefix("/image?apres=") {
        servir_image(connexion, apres.parse().unwrap_or(0)).await
    } else {
        connexion.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\n\r\n").await?;
        Ok(())
    }
}

/// Envoie la dernière image du lecteur si elle est plus récente que `apres`.
/// S'il n'y en a pas encore, on attend un peu (jusqu'à 60 ms) avant de répondre
/// "rien de neuf" : l'interface ne tourne pas à vide.
async fn servir_image(mut connexion: TcpStream, apres: u64) -> anyhow::Result<()> {
    let mut image = images::courante_apres(apres);
    for _ in 0..12 {
        if image.is_some() {
            break;
        }
        tokio::time::sleep(Duration::from_millis(5)).await;
        image = images::courante_apres(apres);
    }
    let cors = "Access-Control-Allow-Origin: *\r\nAccess-Control-Expose-Headers: X-Largeur, X-Hauteur, X-Numero, X-Jpeg\r\nCache-Control: no-store\r\n";
    match image {
        None => connexion.write_all(format!("HTTP/1.1 204 No Content\r\n{cors}Content-Length: 0\r\n\r\n").as_bytes()).await?,
        Some(i) => {
            let entete = format!(
                "HTTP/1.1 200 OK\r\n{cors}Content-Type: application/octet-stream\r\nContent-Length: {}\r\nX-Largeur: {}\r\nX-Hauteur: {}\r\nX-Numero: {}\r\nX-Jpeg: {}\r\nConnection: close\r\n\r\n",
                i.octets.len(),
                i.largeur,
                i.hauteur,
                i.numero,
                u8::from(i.jpeg)
            );
            connexion.write_all(entete.as_bytes()).await?;
            connexion.write_all(&i.octets).await?;
        }
    }
    connexion.flush().await?;
    Ok(())
}
