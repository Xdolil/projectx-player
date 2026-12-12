// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  fiche/types.ts : ce que la fiche échange avec App et avec TMDB (tmdb.rs)
// =====================================================================
import type { Video } from "../../lib/stremio";

/** Ce que la fiche donne à App pour lancer la lecture (et pour l'historique). */
export type ContexteLecture = {
  cle: string;
  titre: string;
  sousTitre?: string;
  affiche?: string | null;
  fond?: string | null;
  meta: { id: string; type: string };
  /** Séries : tous les épisodes, pour enchaîner sur le suivant. */
  episodes?: Video[];
  /** Durée en minutes (pour estimer le débit des sources suivantes). */
  dureeMinutes?: number | null;
};

export type Personne = { nom: string; role: string | null; photo: string | null };
export type Fournisseur = { nom: string; logo: string | null };
export type Reco = { tmdb_id: number; sorte: string; titre: string; affiche: string | null; annee: string | null; note: number | null };

export type FicheTmdb = {
  tmdb_id: number;
  titre: string;
  titre_original: string | null;
  resume: string | null;
  slogan: string | null;
  note: number | null;
  votes: number | null;
  genres: string[];
  duree: number | null;
  date: string | null;
  affiche: string | null;
  fond: string | null;
  casting: Personne[];
  realisation: string[];
  bandes_annonces: { nom: string; cle: string; genre: string; langue: string | null }[];
  recommandations: Reco[];
  ou_regarder: { lien: string | null; abonnement: Fournisseur[]; location: Fournisseur[]; achat: Fournisseur[]; gratuit: Fournisseur[] };
};

const deuxChiffres = (n: number | null) => String(n ?? 0).padStart(2, "0");
export const codeEpisode = (v: Video) => `S${deuxChiffres(v.saison)}E${deuxChiffres(v.episode)}`;
