// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  reperes.ts : "Passer l'intro" et le générique de fin, série par série
//
//  Aucune base publique ne donne les minutages d'intro de toutes les
//  séries. ProjectX Player apprend donc avec toi : marque une fois la fin
//  de l'intro (et le début du générique) dans un épisode, et les épisodes
//  suivants de la même série sauront les passer.
//  Sans repère enregistré, "Passer l'intro" avance de 85 secondes (la durée
//  d'une intro typique).
// =====================================================================
import { cle } from "./stockage";

export type Reperes = {
  /** Fin de l'intro (secondes depuis le début de l'épisode). */
  introFin?: number;
  /** Temps avant la fin où commence le générique (secondes). */
  generiqueAvantFin?: number;
};

export const SAUT_INTRO_PAR_DEFAUT = 85;
/** Le bouton "Passer l'intro" est proposé pendant les premières minutes. */
export const FENETRE_INTRO = 300;

const nomCle = (serieId: string) => cle(`reperes_${serieId}`);

export function lireReperes(serieId: string): Reperes {
  try {
    return JSON.parse(localStorage.getItem(nomCle(serieId)) ?? "{}");
  } catch {
    return {};
  }
}

export function enregistrerReperes(serieId: string, modif: Reperes) {
  localStorage.setItem(nomCle(serieId), JSON.stringify({ ...lireReperes(serieId), ...modif }));
}
