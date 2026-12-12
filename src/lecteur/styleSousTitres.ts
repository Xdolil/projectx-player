// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  styleSousTitres.ts : l'apparence des sous-titres, entièrement réglable
//  (taille, couleur, contour, fond, opacité, position, police) et
//  retenue pour toutes les vidéos.
// =====================================================================
import type { CSSProperties } from "react";
import { cle } from "../lib/stockage";

export type StyleSousTitres = {
  taille: number; // 0.6 à 2.5 (multiplie la taille de base)
  couleur: string; // couleur du texte
  contour: boolean; // contour noir épais façon BD
  fond: string; // couleur du fond
  opaciteFond: number; // 0 (pas de fond) à 1 (opaque)
  position: number; // distance au bas de l'image, en % (2 à 45)
  police: "fredoka" | "arial" | "georgia" | "comic";
  gras: boolean;
};

export const STYLE_PAR_DEFAUT: StyleSousTitres = {
  taille: 1,
  couleur: "#ffffff",
  contour: true,
  fond: "#000000",
  opaciteFond: 0.35,
  position: 9,
  police: "fredoka",
  gras: true,
};

export const COULEURS_TEXTE = ["#ffffff", "#ffd21f", "#7df9ff", "#9dff8a", "#ff9ad5", "#141414"];
export const COULEURS_FOND = ["#000000", "#141414", "#1f3b73", "#ffd21f", "#ffffff"];
export const POLICES: Record<StyleSousTitres["police"], string> = {
  fredoka: '"Fredoka", sans-serif',
  arial: "Arial, sans-serif",
  georgia: "Georgia, serif",
  comic: '"Comic Sans MS", cursive',
};

const CLE = cle("style_sous_titres");

export function lireStyle(): StyleSousTitres {
  try {
    return { ...STYLE_PAR_DEFAUT, ...JSON.parse(localStorage.getItem(CLE) ?? "{}") };
  } catch {
    return STYLE_PAR_DEFAUT;
  }
}

export function enregistrerStyle(s: StyleSousTitres) {
  localStorage.setItem(CLE, JSON.stringify(s));
}

/** "#rrggbb" + opacité → "rgba(r,g,b,a)" */
function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Le style CSS du bloc de sous-titres (position, police, taille). */
export function styleBloc(s: StyleSousTitres, controlesVisibles: boolean): CSSProperties {
  return {
    bottom: `${controlesVisibles ? Math.max(s.position, 17) : s.position}%`,
    fontFamily: POLICES[s.police],
    fontWeight: s.gras ? 700 : 400,
    fontSize: `calc(clamp(16px, 2.6vw, 44px) * ${s.taille})`,
    color: s.couleur,
  };
}

/** Le style CSS de chaque ligne (fond et contour). */
export function styleLigne(s: StyleSousTitres): CSSProperties {
  const ombre = "-2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 0 #000, 0 3px 0 #000, 3px 0 0 #000";
  return { background: rgba(s.fond, s.opaciteFond), textShadow: s.contour ? ombre : "none" };
}
