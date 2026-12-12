// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  miseAJour.ts : vérifie la dernière release GitHub au démarrage.
//  L'app ne s'auto-installe pas : elle propose le téléchargement.
// =====================================================================
import { getVersion } from "@tauri-apps/api/app";
import { cle } from "./stockage";

const DEPOT = "Xdolil/projectx-player";
const IGNOREE = "maj_ignoree";

export type MiseAJour = { version: string; url: string };

function nombres(version: string) {
  return version
    .replace(/^v/i, "")
    .split("-")[0]
    .split(".")
    .map((n) => Number.parseInt(n, 10) || 0);
}

function estPlusRecente(candidate: string, actuelle: string) {
  const a = nombres(candidate);
  const b = nombres(actuelle);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  }
  return false;
}

/** Dernière release plus récente que l'app, ou null (hors ligne, à jour, ignorée). */
export async function chercherMiseAJour(): Promise<MiseAJour | null> {
  try {
    const reponse = await fetch(`https://api.github.com/repos/${DEPOT}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!reponse.ok) return null;
    const release = await reponse.json();
    const version = String(release.tag_name ?? "").replace(/^v/i, "");
    const url = String(release.html_url ?? "");
    if (!version || !url) return null;
    if (!estPlusRecente(version, await getVersion())) return null;
    if (localStorage.getItem(cle(IGNOREE)) === version) return null;
    return { version, url };
  } catch {
    return null;
  }
}

/** Ne plus proposer cette version (l'utilisateur a cliqué sur Plus tard). */
export function ignorerMiseAJour(version: string) {
  localStorage.setItem(cle(IGNOREE), version);
}
