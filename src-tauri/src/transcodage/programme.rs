// © 2026 Dolil — ProjectX Player (MIT)
//! Trouver ffmpeg / ffprobe, et proposer de l'installer s'il manque.
//!
//! ffmpeg n'est PAS mis dans l'installateur (il pèse plus de 200 Mo) : seuls
//! ceux qui en ont besoin l'installent, en un clic, avec winget (l'outil
//! officiel de Microsoft, déjà présent sur Windows 10 et 11).
use super::*;

/// Où est `nom` (ffmpeg, ffprobe) : à côté de l'app, dans le PATH, ou installé
/// par winget (ses raccourcis n'arrivent dans le PATH qu'au prochain lancement).
pub(crate) fn trouver_programme(nom: &str) -> PathBuf {
    let exe = format!("{nom}.exe");
    let mut dossiers: Vec<PathBuf> = std::env::current_exe().ok().and_then(|e| e.parent().map(PathBuf::from)).into_iter().collect();
    if let Some(path) = std::env::var_os("PATH") {
        dossiers.extend(std::env::split_paths(&path));
    }
    if let Some(local) = std::env::var_os("LOCALAPPDATA").map(PathBuf::from) {
        dossiers.push(local.join("Microsoft").join("WinGet").join("Links"));
        // Le dossier du paquet winget lui-même (…\Packages\Gyan.FFmpeg…\ffmpeg-x.y\bin).
        let paquets = std::fs::read_dir(local.join("Microsoft").join("WinGet").join("Packages")).into_iter().flatten().flatten();
        for paquet in paquets.filter(|p| p.file_name().to_string_lossy().starts_with("Gyan.FFmpeg")) {
            let versions = std::fs::read_dir(paquet.path()).into_iter().flatten().flatten();
            dossiers.extend(versions.map(|v| v.path().join("bin")));
        }
    }
    dossiers.into_iter().map(|d| d.join(&exe)).find(|p| p.is_file()).unwrap_or_else(|| PathBuf::from(nom))
}

/// ffmpeg est-il installé ? Un « oui » est retenu ; un « non » est revérifié
/// (l'utilisateur vient peut-être de l'installer).
pub async fn ffmpeg_disponible() -> bool {
    static PRESENT: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
    if PRESENT.load(Ordering::Relaxed) {
        return true;
    }
    let ok = commande("ffmpeg").arg("-version").stdout(Stdio::null()).stderr(Stdio::null()).status().await.is_ok_and(|s| s.success());
    PRESENT.store(ok, Ordering::Relaxed);
    ok
}

/// Ouvre une fenêtre qui installe ffmpeg avec winget. La fenêtre reste visible :
/// l'utilisateur voit tout et accepte lui-même les conditions de winget.
#[tauri::command]
pub fn installer_ffmpeg() -> Result<(), String> {
    std::process::Command::new("cmd")
        .args(["/c", "start", "ProjectX Player - ffmpeg", "cmd", "/k", "winget install --id Gyan.FFmpeg.Essentials -e"])
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Impossible de lancer winget : {e}"))
}
