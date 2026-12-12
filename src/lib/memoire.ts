// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  memoire.ts : ce que ProjectX Player retient entre deux lancements
//   - l'historique de visionnage (pour "Continuer à regarder" et reprendre
//     un film là où on l'avait laissé, comme Streambert)
//   - les favoris
//  Tout est gardé dans le navigateur de l'app (localStorage).
// =====================================================================
import type { Flux, MetaApercu } from "./stremio";
import { cle } from "./stockage";

export type ModeLecture = "torrent" | "http" | "fichier";

/** Comment relancer une vidéo depuis l'historique. */
export type Relance =
  | { genre: "flux"; flux: Flux }
  | { genre: "archive"; identifiant: string }
  | { genre: "torrent"; source: string }
  | { genre: "direct"; source: string; mode: ModeLecture };

export type EntreeHistorique = {
  cle: string; // identifiant unique de la vidéo (film, ou épisode d'une série)
  titre: string;
  sousTitre?: string; // ex. "S01E03 · Le titre de l'épisode"
  affiche?: string | null;
  fond?: string | null;
  meta?: { id: string; type: string }; // pour rouvrir la fiche
  position: number; // secondes
  duree: number; // secondes
  maj: number; // date de la dernière lecture (ms)
  relance: Relance;
};

const CLE_HISTORIQUE = cle("historique");
const CLE_FAVORIS = cle("favoris");

function lire<T>(cle: string, defaut: T): T {
  try {
    return JSON.parse(localStorage.getItem(cle) ?? "") as T;
  } catch {
    return defaut;
  }
}

// ---------- Historique ----------

export function lireHistorique(): EntreeHistorique[] {
  return lire<EntreeHistorique[]>(CLE_HISTORIQUE, []).sort((a, b) => b.maj - a.maj);
}

/** Les vidéos commencées mais pas finies (moins de 95 %). Les directs (sans durée) n'y vont pas. */
export function aContinuer(): EntreeHistorique[] {
  return lireHistorique().filter((e) => e.duree > 0 && e.position > 20 && e.position / e.duree < 0.95);
}

export function enregistrerProgression(entree: EntreeHistorique) {
  const liste = lireHistorique().filter((e) => e.cle !== entree.cle);
  liste.unshift(entree);
  localStorage.setItem(CLE_HISTORIQUE, JSON.stringify(liste.slice(0, 60)));
}

export function retirerHistorique(cle: string) {
  localStorage.setItem(CLE_HISTORIQUE, JSON.stringify(lireHistorique().filter((e) => e.cle !== cle)));
}

/** Où reprendre cette vidéo (undefined = depuis le début). */
export function positionSauvee(cle: string): number | undefined {
  const e = lireHistorique().find((x) => x.cle === cle);
  if (!e || e.position < 20 || (e.duree > 0 && e.position / e.duree > 0.95)) return undefined;
  return e.position;
}

/** La progression (0 à 1) d'une fiche, pour la petite barre sur les affiches. */
export function progressionDe(metaId: string): number | undefined {
  const e = lireHistorique().find((x) => x.meta?.id === metaId);
  return e && e.duree > 0 ? Math.min(1, e.position / e.duree) : undefined;
}

// ---------- Favoris ----------

export function lireFavoris(): MetaApercu[] {
  return lire<MetaApercu[]>(CLE_FAVORIS, []);
}

export function estFavori(id: string) {
  return lireFavoris().some((m) => m.id === id);
}

/** Ajoute ou retire des favoris. Renvoie le nouvel état. */
export function basculerFavori(meta: MetaApercu): boolean {
  const liste = lireFavoris();
  const deja = liste.some((m) => m.id === meta.id);
  const nouvelle = deja ? liste.filter((m) => m.id !== meta.id) : [meta, ...liste];
  localStorage.setItem(CLE_FAVORIS, JSON.stringify(nouvelle));
  return !deja;
}

// ---------- Petits outils ----------

export function formaterTemps(secondes: number) {
  const s = Math.floor(secondes % 60).toString().padStart(2, "0");
  const m = Math.floor((secondes / 60) % 60).toString().padStart(2, "0");
  const h = Math.floor(secondes / 3600);
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
}

export function formaterTaille(octets: number) {
  if (octets >= 1e9) return (octets / 1e9).toFixed(2) + " Go";
  if (octets >= 1e6) return (octets / 1e6).toFixed(0) + " Mo";
  return (octets / 1e3).toFixed(0) + " Ko";
}
