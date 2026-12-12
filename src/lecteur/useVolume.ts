// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  useVolume : le volume, réactif et retenu d'une vidéo à l'autre.
//
//  Avant, le curseur attendait la réponse de Rust (4 fois par seconde) :
//  il "sautait" et semblait ne pas marcher. Maintenant, il bouge tout de
//  suite (état local) et Rust suit. Le volume et le mode muet sont
//  gardés (localStorage) : la vidéo suivante démarre au même niveau.
//  La molette de la souris sur la vidéo change aussi le volume.
// =====================================================================
import { useCallback, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { cle } from "../lib/stockage";

const CLE_VOLUME = cle("volume");
const CLE_MUET = cle("muet");

export function volumeSauve(): { volume: number; muet: boolean } {
  const v = Number(localStorage.getItem(CLE_VOLUME));
  return { volume: Number.isFinite(v) && localStorage.getItem(CLE_VOLUME) !== null ? v : 1, muet: localStorage.getItem(CLE_MUET) === "1" };
}

export function useVolume(montrerBulle: (texte: string) => void) {
  const [son, setSon] = useState(volumeSauve);

  const regler = useCallback(
    (volume: number, annoncer = false) => {
      const v = Math.min(1, Math.max(0, Math.round(volume * 100) / 100));
      setSon({ volume: v, muet: false });
      localStorage.setItem(CLE_VOLUME, String(v));
      localStorage.setItem(CLE_MUET, "0");
      invoke("regler_volume", { volume: v }).catch(() => {});
      if (annoncer) montrerBulle(`${v === 0 ? "🔇" : v < 0.5 ? "🔉" : "🔊"} ${Math.round(v * 100)} %`);
    },
    [montrerBulle],
  );

  const basculerMuet = useCallback(() => {
    setSon((s) => {
      const muet = !s.muet;
      localStorage.setItem(CLE_MUET, muet ? "1" : "0");
      invoke("basculer_muet").catch(() => {});
      montrerBulle(muet ? "🔇 Muet" : `🔊 ${Math.round(s.volume * 100)} %`);
      return { ...s, muet };
    });
  }, [montrerBulle]);

  /** Molette : +/− 5 % par cran. */
  const molette = useCallback(
    (e: React.WheelEvent) => {
      if ((e.target as HTMLElement).closest(".menu-lecteur, .panneau-lecteur")) return;
      regler(son.volume + (e.deltaY < 0 ? 0.05 : -0.05), true);
    },
    [regler, son.volume],
  );

  return { volume: son.volume, muet: son.muet, regler, basculerMuet, molette };
}
