// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  qualite.ts : la qualité (résolution) d'une source et le filtre par
//  qualité de la liste des sources d'un film ou d'une série.
//
//  La qualité n'est pas une donnée structurée des addons Stremio : elle
//  est écrite dans le titre ("1080p", "4K", "720p"…). On la détecte
//  avec resolutionDe() (connexion.ts) et on ne propose une qualité que
//  si elle est réellement présente dans la liste.
// =====================================================================
import { t } from "./i18n";
import { resolutionDe } from "./connexion";
import type { Flux } from "./stremio";

/** Ce qui est filtré : toutes les sources, une hauteur précise, ou la qualité inconnue. */
export type QualiteFiltre = number | "toutes" | "inconnue";

/** Hauteur verticale détectée dans le nom/titre de la source (2160, 1080, 720…), null si inconnue. */
export function qualiteDe(f: Flux): number | null {
  const texte = `${f.nom} ${f.titre}`;
  const r = resolutionDe(texte);
  if (r !== null) return r;
  const bas = texte.toLowerCase();
  if (/\b1080i\b/.test(bas)) return 1080;
  if (/\bfhd\b|full\s*hd/.test(bas)) return 1080;
  return null;
}

/** "4K (2160p)", "1080p"… ; null → qualité inconnue (traduit). */
export function labelQualite(hauteur: number | null): string {
  if (hauteur === null) return t("fiche.qualiteInconnue");
  if (hauteur >= 4320) return `8K (${hauteur}p)`;
  if (hauteur >= 2160) return `4K (${hauteur}p)`;
  return `${hauteur}p`;
}

/** Un groupe de qualité présente dans la liste. */
export type GroupeQualite = { cle: string; hauteur: number | null; nombre: number };

/** Qualités réellement disponibles dans `flux`, de la plus haute à la plus basse ; inconnue en dernier. */
export function qualitesDisponibles(flux: Flux[]): GroupeQualite[] {
  const compte = new Map<number | null, number>();
  for (const f of flux) {
    const h = qualiteDe(f);
    compte.set(h, (compte.get(h) ?? 0) + 1);
  }
  const groupes: GroupeQualite[] = [...compte.entries()].map(([hauteur, nombre]) => ({
    cle: hauteur === null ? "inconnue" : String(hauteur),
    hauteur,
    nombre,
  }));
  groupes.sort((a, b) => {
    if (a.hauteur === null) return 1;
    if (b.hauteur === null) return -1;
    return b.hauteur - a.hauteur;
  });
  return groupes;
}

/** Une source passe-t-elle le filtre qualité ? */
export function passeFiltreQualite(f: Flux, filtre: QualiteFiltre): boolean {
  if (filtre === "toutes") return true;
  const h = qualiteDe(f);
  return filtre === "inconnue" ? h === null : h === filtre;
}
