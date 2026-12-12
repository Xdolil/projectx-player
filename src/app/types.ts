// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  app/types.ts : les types partagés par la coquille de l'app
// =====================================================================
import type { NomPage } from "../components/BarreLaterale";
import type { Progression } from "../lib/demarrage";
import type { MonLien } from "../lib/liens";
import type { ModeLecture, Relance } from "../lib/memoire";
import type { CatalogueInfo, MetaApercu, Video } from "../lib/stremio";

/** La page affichée (avec un historique pour le bouton "retour"). */
export type Page =
  | { nom: NomPage }
  | { nom: "recherche"; texte: string }
  | { nom: "fiche"; apercu: MetaApercu }
  | { nom: "decouvrir"; initial?: CatalogueInfo };

/** Tout ce qu'il faut savoir sur la vidéo en cours. */
export type EnLecture = {
  source: string;
  mode: ModeLecture;
  titre: string;
  sousTitre?: string;
  cle: string;
  affiche?: string | null;
  fond?: string | null;
  meta?: { id: string; type: string };
  relance: Relance;
  positionDepart?: number;
  episodes?: Video[];
  dureeMinutes?: number | null;
  /** Lu depuis "Mes liens" : sa playlist s'affiche dans le panneau du lecteur. */
  lien?: MonLien;
};

export type InfosSansSource = Omit<EnLecture, "source" | "mode" | "positionDepart">;

/** La fenêtre de démarrage (recherche des pairs, préchargement, erreur). */
export type Demarrage = { titre: string; progression: Progression | null; erreur: string | null; note?: string };

export const EXTENSIONS_VIDEO = /\.(mkv|mp4|m4v|webm|avi|mov|ts|m2ts|wmv|mpg|mp3|flac|ogg|opus|wav)$/i;
export const EXTENSIONS_SOUS_TITRES = /\.(srt|vtt)$/i;
export const EXTENSIONS_PLAYLIST = /\.(m3u8?)$/i;
