// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  useSeries : les épisodes d'une série dans le lecteur
//  (lancer un autre épisode, l'épisode suivant, le panneau de droite).
// =====================================================================
import { invoke } from "@tauri-apps/api/core";
import { meilleureSource } from "../lib/connexion";
import { voisins } from "../lib/liens";
import type { Flux, Video } from "../lib/stremio";
import type { DonneesPanneau } from "../lecteur/types";
import type { EnLecture } from "./types";
import type { Lecture } from "./useLecture";
import type { Sources } from "./useSources";

const deuxChiffres = (n: number | null) => String(n ?? 0).padStart(2, "0");
export const titreEpisode = (v: Video) => `S${deuxChiffres(v.saison)}E${deuxChiffres(v.episode)} · ${v.titre}`;

export function useSeries(lecture: Lecture, sources: Sources) {
  /** Lance un épisode, avec le même addon que l'épisode en cours si possible. */
  async function lancerEpisode(l: EnLecture, video: Video) {
    if (!l.meta) return;
    const meta = l.meta;
    const sousTitre = titreEpisode(video);
    const flux = await invoke<Flux[]>("flux_stremio", { sorte: meta.type, id: video.id, nom: l.titre, annee: null }).catch(() => [] as Flux[]);
    const addonActuel = l.relance.genre === "flux" ? l.relance.flux.addon : null;
    const lisibles = flux.filter((f) => f.genre !== "externe");
    const choisi = lisibles.find((f) => f.addon === addonActuel) ?? meilleureSource(flux, l.dureeMinutes ?? null);
    if (!choisi) return lecture.erreur(sousTitre, "Aucune source trouvée pour cet épisode.");
    sources.flux(
      choisi,
      { cle: video.id, titre: l.titre, sousTitre, affiche: l.affiche, fond: video.miniature ?? l.fond, meta, episodes: l.episodes, dureeMinutes: l.dureeMinutes },
      lisibles.filter((f) => f !== choisi).slice(0, 4),
    );
  }

  function suivant(l: EnLecture): { titre: string; lancer: () => void } | null {
    const i = l.episodes?.findIndex((v) => v.id === l.cle) ?? -1;
    const prochain = i >= 0 ? l.episodes![i + 1] : undefined;
    return prochain && l.meta ? { titre: titreEpisode(prochain), lancer: () => lancerEpisode(l, prochain) } : null;
  }

  /** Le panneau de droite du lecteur : épisodes, ou playlist de liens. */
  function panneau(l: EnLecture): DonneesPanneau | null {
    if (l.lien) return { mode: "playlist", liens: voisins(l.lien), courant: l.lien.url, onLien: sources.lien };
    if (l.episodes?.length) return { mode: "episodes", episodes: l.episodes, courant: l.cle, onEpisode: (v) => lancerEpisode(l, v) };
    return null;
  }

  return { suivant, panneau };
}
