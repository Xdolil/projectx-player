// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  types.ts : les données échangées entre le lecteur et Rust (video.rs)
// =====================================================================
import type { MonLien } from "../lib/liens";
import type { Video } from "../lib/stremio";

/** Renvoyé par `infos_video` 4 fois par seconde. */
export type InfosVideo = {
  position: number;
  duree: number | null;
  etat: string; // "chargement", "mise en mémoire", "lecture", "pause", "fin", "erreur"
  erreur: string | null;
  volume: number;
  muet: boolean;
  decodeur: string;
  transcode: boolean;
  en_direct: boolean;
  decalage: number; // départ de ffmpeg (pour caler les sous-titres intégrés)
};

/** Renvoyé par `stats_torrent` (torrents seulement). */
export type StatsTorrent = { vitesse_mbps: number; pairs: number; progression: number; termine: boolean; taille: number };

/** Le panneau de droite : épisodes de la série, ou playlist (liens / IPTV). */
export type DonneesPanneau =
  | { mode: "episodes"; episodes: Video[]; courant: string; onEpisode: (v: Video) => void }
  | { mode: "playlist"; liens: MonLien[]; courant: string; onLien: (l: MonLien) => void };

export type ModeSource = "torrent" | "http" | "fichier";

export type PropsLecteur = {
  source: string;
  titre: string;
  sousTitre?: string;
  mode: ModeSource;
  /** Reprendre la vidéo à cette position (secondes). */
  positionDepart?: number;
  /** Appelé toutes les 5 secondes avec la position, pour l'historique. */
  onProgression?: (position: number, duree: number) => void;
  /** Pour demander des sous-titres aux addons (OpenSubtitles). */
  idSousTitres?: { sorte: string; id: string };
  /** Un fichier .srt/.vtt glissé sur la fenêtre pendant la lecture. */
  sousTitresDeposes?: { nom: string; texte: string } | null;
  /** L'épisode suivant (séries) : un compte à rebours apparaît à la fin. */
  suivant?: { titre: string; lancer: () => void } | null;
  panneau?: DonneesPanneau | null;
  /** Identifiant de la série (pour "Passer l'intro" et les repères). */
  serieId?: string;
  onFermer: () => void;
};
