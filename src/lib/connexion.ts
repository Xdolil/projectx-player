// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  connexion.ts : le "mode connexion lente"
//
//  On ne peut pas compresser une vidéo qui vient d'Internet AVANT qu'elle
//  arrive chez nous. La vraie "compression" pour une petite connexion,
//  c'est donc de CHOISIR la version déjà compressée (720p plutôt que 4K,
//  1,2 Go plutôt que 15 Go) et de garder plus d'avance (tampon).
//
//  Ce fichier estime le débit dont chaque source a besoin (à partir de sa
//  taille et de sa résolution, écrites dans le titre par les addons) et le
//  compare à ta vitesse de connexion mesurée.
// =====================================================================
import type { Flux } from "./stremio";
import { cle } from "./stockage";

const CLE_VITESSE = cle("vitesse_connexion");
const CLE_MODE = cle("mode_lent");

export function vitesseConnexion(): number | null {
  const v = Number(localStorage.getItem(CLE_VITESSE));
  return v > 0 ? v : null;
}
export function enregistrerVitesse(moParSeconde: number) {
  localStorage.setItem(CLE_VITESSE, String(moParSeconde));
}

/** "non" (par défaut : illimité), "auto" (activé si la connexion mesurée est < 2,5 Mo/s) ou "oui". */
export function modeLent(): "auto" | "oui" | "non" {
  const v = localStorage.getItem(CLE_MODE);
  return v === "oui" || v === "auto" ? v : "non";
}
export function choisirModeLent(v: "auto" | "oui" | "non") {
  localStorage.setItem(CLE_MODE, v);
}
export function modeLentActif() {
  const m = modeLent();
  if (m !== "auto") return m === "oui";
  const v = vitesseConnexion();
  return v !== null && v < 2.5;
}

/** Nombre de seeders écrit dans le titre ("👤 120", "Seeders: 12", "S:5"…). */
export function seedersDe(texte: string): number | null {
  const m = texte.match(/👤\s*(\d+)/) ?? texte.match(/seed(?:er)?s?\s*[:=]?\s*(\d+)/i) ?? texte.match(/\bS\s*:\s*(\d+)/);
  return m ? Number(m[1]) : null;
}

/** Résolution écrite dans le titre ("2160p", "4K", "1080p", "720p"…). */
export function resolutionDe(texte: string): number | null {
  const t = texte.toLowerCase();
  if (/4320p|\b8k\b/.test(t)) return 4320;
  if (/2160p|\b4k\b|\buhd\b/.test(t)) return 2160;
  const m = t.match(/\b(1440|1080|720|576|480|360)[pi]\b/);
  if (m) return Number(m[1]);
  // Largeur × hauteur écrite en clair : « 1920x1080 », « 3840×2160 »…
  const wh = t.match(/\b(?:\d{3,4})\s*[x×]\s*(2160|1440|1080|720|576|480|360)\b/);
  if (wh) return Number(wh[1]);
  // Les DVD sont en définition standard (480p / 576p).
  return /\bdvd(?:rip|scr|5|9)?\b/.test(t) ? 480 : null;
}

/** Taille du fichier écrite dans le titre ("💾 1.4 GB", "850 MB", "2,3 Go"…), en Mo. */
export function tailleDe(texte: string): number | null {
  const m = texte.match(/(\d+(?:[.,]\d+)?)\s*(gb|go|gib|mb|mo|mib)\b/i);
  if (!m) return null;
  const n = parseFloat(m[1].replace(",", "."));
  return /g/i.test(m[2]) ? n * 1024 : n;
}

/** Débit estimé en Mo/s (taille ÷ durée, sinon une valeur typique par résolution). */
export function debitEstime(f: Flux, dureeMinutes: number | null): number | null {
  const texte = `${f.nom} ${f.titre}`;
  const taille = tailleDe(texte);
  if (taille && dureeMinutes) return taille / (dureeMinutes * 60);
  const r = resolutionDe(texte);
  const typique: Record<number, number> = { 4320: 8.0, 2160: 3.0, 1440: 1.6, 1080: 1.0, 720: 0.5, 576: 0.3, 480: 0.25, 360: 0.15 };
  return r ? typique[r] ?? null : null;
}

export type Verdict = { debit: number | null; fluide: boolean | null; texte: string };

/** Cette source passe-t-elle avec ta connexion ? (marge de 25 %) */
export function verdict(f: Flux, dureeMinutes: number | null): Verdict {
  const debit = debitEstime(f, dureeMinutes);
  const vitesse = vitesseConnexion();
  if (debit === null) return { debit, fluide: null, texte: "" };
  const besoin = `~${debit.toFixed(debit < 1 ? 2 : 1)} Mo/s`;
  if (vitesse === null) return { debit, fluide: null, texte: besoin };
  const fluide = debit * 1.25 <= vitesse;
  return { debit, fluide, texte: fluide ? `✓ fluide (${besoin})` : `⚠ lourd (${besoin})` };
}

/** "120 min" → 120 */
export function minutesDe(duree: string | null | undefined): number | null {
  const m = duree?.match(/(\d+)/);
  return m ? Number(m[1]) : null;
}

/**
 * La meilleure source à lancer d'un clic :
 *  - mode normal (par défaut) : la première source lisible qui a des seeders ;
 *  - mode connexion lente : la plus belle qui reste fluide, sinon la plus légère.
 */
export function meilleureSource(flux: Flux[], dureeMinutes: number | null): Flux | undefined {
  // On évite les torrents annoncés avec 0 seeder (ils ne démarreront jamais).
  const lisibles = flux.filter((f) => f.genre !== "externe" && seedersDe(`${f.nom} ${f.titre}`) !== 0);
  if (lisibles.length === 0) return flux.find((f) => f.genre !== "externe");
  if (!modeLentActif()) return lisibles[0];
  const notes = lisibles.map((f) => ({ f, v: verdict(f, dureeMinutes), r: resolutionDe(`${f.nom} ${f.titre}`) ?? 0 }));
  const fluides = notes.filter((n) => n.v.fluide).sort((a, b) => b.r - a.r);
  if (fluides.length) return fluides[0].f;
  const connus = notes.filter((n) => n.v.debit !== null).sort((a, b) => a.v.debit! - b.v.debit!);
  return connus[0]?.f ?? lisibles[0];
}
