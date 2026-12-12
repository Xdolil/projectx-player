// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  demarrage.ts : appeler une commande Rust qui démarre une lecture en
//  recevant ses nouvelles en direct (recherche des pairs, préchargement).
// =====================================================================
import { Channel, invoke } from "@tauri-apps/api/core";

/** Les nouvelles envoyées par Rust (voir `Progression` dans torrent.rs). */
export type Progression =
  | { etape: "metadonnees"; secondes: number }
  | { etape: "prechargement"; pourcentage: number; vitesse_mbps: number; pairs: number };

/** Ce qu'une lecture prête renvoie. */
export type Pret = { url: string; mode?: "torrent" | "http"; nom?: string };

export async function demarrerAvecProgression(
  commande: string,
  args: Record<string, unknown>,
  surProgression: (p: Progression) => void,
): Promise<Pret> {
  const canal = new Channel<Progression>();
  canal.onmessage = surProgression;
  return invoke<Pret>(commande, { ...args, canal });
}

/** Ce texte ressemble-t-il à un torrent (plutôt qu'à une recherche) ? */
export function estUnTorrent(texte: string) {
  const t = texte.trim().toLowerCase();
  return (
    t.startsWith("magnet:") ||
    /^[0-9a-f]{40}$/.test(t) ||
    /^[a-z2-7]{32}$/.test(t) ||
    (/^https?:\/\//.test(t) && t.split("?")[0].endsWith(".torrent")) ||
    t.endsWith(".torrent")
  );
}

/** Le nom du film dans un lien magnet (paramètre "dn"), si présent. */
export function nomDansMagnet(magnet: string) {
  try {
    return new URLSearchParams(magnet.split("?")[1] ?? "").get("dn") ?? undefined;
  } catch {
    return undefined;
  }
}
