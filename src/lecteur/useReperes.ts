// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  useReperes : "Passer l'intro" et le générique, série par série
//  (voir lib/reperes.ts), plus le zapping dans la playlist.
// =====================================================================
import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { t } from "../lib/i18n";
import { FENETRE_INTRO, Reperes, SAUT_INTRO_PAR_DEFAUT, enregistrerReperes, lireReperes } from "../lib/reperes";
import type { RefInfos } from "./useInfos";
import type { DonneesPanneau, InfosVideo } from "./types";

export function useReperes(serieId: string | undefined, infosRef: RefInfos, montrerBulle: (t: string) => void) {
  const [reperes, setReperes] = useState<Reperes>(() => (serieId ? lireReperes(serieId) : {}));

  const enregistrer = (modif: Reperes, message: string) => {
    if (!serieId) return;
    enregistrerReperes(serieId, modif);
    setReperes(lireReperes(serieId));
    montrerBulle(`🎯 ${message}`);
  };

  const marquerIntro = () => {
    const i = infosRef.current.infos;
    if (i) enregistrer({ introFin: Math.round(i.position) }, t("lecteur.introMarquee"));
  };

  const marquerGenerique = () => {
    const i = infosRef.current.infos;
    if (i?.duree) enregistrer({ generiqueAvantFin: Math.round(i.duree - i.position) }, t("lecteur.generiqueMarque"));
  };

  const passerIntro = () => {
    const i = infosRef.current.infos;
    if (!i) return;
    invoke("aller_a", { secondes: reperes.introFin ?? i.position + SAUT_INTRO_PAR_DEFAUT });
    montrerBulle(t("lecteur.passerIntro"));
  };

  /** Le bouton "Passer l'intro" est-il à proposer maintenant ? */
  const intro = (infos: InfosVideo | null) => {
    const p = infos?.position ?? 0;
    if (!serieId || infos?.en_direct || p <= 3 || p >= FENETRE_INTRO) return false;
    return reperes.introFin ? p < reperes.introFin - 2 : p < 200;
  };

  return { seuilSuivant: reperes.generiqueAvantFin ?? 20, marquerIntro, marquerGenerique, passerIntro, intro };
}

/** Chaîne précédente / suivante dans la playlist du panneau. */
export function zapper(panneau: DonneesPanneau | null | undefined, sens: number) {
  if (panneau?.mode !== "playlist") return;
  const i = panneau.liens.findIndex((l) => l.url === panneau.courant);
  const cible = panneau.liens[(i + sens + panneau.liens.length) % panneau.liens.length];
  if (cible) panneau.onLien(cible);
}
