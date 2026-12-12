// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  stremio.ts : les types échangés avec stremio.rs (côté Rust)
// =====================================================================
export type CatalogueInfo = {
  addon_id: string;
  addon_nom: string;
  type: string;
  id: string;
  nom: string;
  recherche: boolean;
  genres: string[];
  genre_obligatoire: boolean;
};

export type MetaApercu = {
  id: string;
  type: string;
  nom: string;
  affiche: string | null;
  annee: string | null;
  description: string | null;
  note: string | null;
  fond: string | null;
  logo: string | null;
  genres: string[];
};

export type ResultatRecherche = { catalogue: CatalogueInfo; metas: MetaApercu[] };

export type Video = {
  id: string;
  titre: string;
  saison: number | null;
  episode: number | null;
  date: string | null;
  miniature: string | null;
};

export type Meta = {
  id: string;
  type: string;
  nom: string;
  affiche: string | null;
  fond: string | null;
  logo: string | null;
  description: string | null;
  annee: string | null;
  duree: string | null;
  note: string | null;
  genres: string[];
  videos: Video[];
  bandes_annonces: string[];
};

export type Flux = {
  addon: string;
  nom: string;
  titre: string;
  genre: "http" | "torrent" | "archive" | "externe";
  url: string | null;
  info_hash: string | null;
  index_fichier: number | null;
  trackers: string[];
  archive_id: string | null;
};

export type AddonInfo = {
  id: string;
  nom: string;
  version: string;
  description: string;
  logo: string | null;
  ressources: string[];
  types: string[];
  url: string;
  integre: boolean;
};

export const NOM_TYPE: Record<string, string> = { movie: "Films", series: "Séries", channel: "Chaînes", tv: "TV" };
