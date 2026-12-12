// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  menu/types.ts : les données du menu ⚙ (renvoyées par `pistes_video`)
// =====================================================================
import type { ReactNode } from "react";
import { nomLangue } from "../../lib/sousTitres";

export type Piste = { index: number; langue: string | null; titre: string | null; codec: string; canaux: number | null; texte: boolean; defaut: boolean };

export type MenuPistes = {
  pistes: { audios: Piste[]; sous_titres: Piste[]; hauteur: number | null; duree: number | null; debit_kbps: number | null } | null;
  variantes: { index: number; hauteur: number | null; debit_kbps: number }[];
  variante_courante: number | null;
  langues_hls: string[];
  audio: number | null;
  hauteur: number | null;
  sous_titre: number | null;
};

export type SousTitreDistant = { addon: string; langue: string; url: string };

/** Le sous-titre affiché en ce moment. */
export type ChoixSousTitre =
  | { genre: "aucun" }
  | { genre: "integre"; index: number }
  | { genre: "distant"; url: string; langue: string }
  | { genre: "fichier"; nom: string };

export type Onglet = "sous-titres" | "style" | "audio" | "qualite";

/** "Français · VFF · AC3 · 5.1" */
export const descriptionPiste = (p: Piste) =>
  [nomLangue(p.langue), p.titre, p.codec.toUpperCase(), p.canaux ? (p.canaux >= 6 ? "5.1" : p.canaux === 2 ? "stéréo" : `${p.canaux} canaux`) : null]
    .filter(Boolean)
    .join(" · ");

/** Une ligne cochable du menu. */
export function Ligne({ actif, onClic, children }: { actif: boolean; onClic: () => void; children: ReactNode }) {
  return (
    <button className={`menu-ligne ${actif ? "actif" : ""}`} onClick={onClic}>
      <span className="menu-coche">{actif ? "●" : "○"}</span>
      <span className="menu-ligne-texte">{children}</span>
    </button>
  );
}
