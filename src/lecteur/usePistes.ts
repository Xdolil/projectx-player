// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  usePistes : le contenu du menu ⚙ (pistes audio, qualités…) et les
//  changements de piste. Un seul changement à la fois ("occupe") : les
//  doubles clics ne lancent plus deux ffmpeg qui se marchent dessus.
// =====================================================================
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { MenuPistes } from "./menu/types";

export function usePistes(etat: string | undefined, montrerBulle: (t: string) => void) {
  const [menu, setMenu] = useState<MenuPistes | null>(null);
  const [occupe, setOccupe] = useState(false);

  const recharger = () => invoke<MenuPistes>("pistes_video").then(setMenu).catch(() => {});

  // Le menu se remplit dès que la vidéo joue.
  useEffect(() => {
    if (etat === "lecture" && !menu) recharger();
  }, [etat]);

  /** Change de piste audio / qualité (et garde la piste de sous-titres intégrée). */
  async function changer(audio: number | null, hauteur: number | null, sousTitre: number | null, texte: string) {
    if (occupe) return;
    setOccupe(true);
    montrerBulle(texte);
    await invoke("choisir_pistes", { audio, hauteur, sousTitre }).catch((e) => montrerBulle("❌ " + String(e)));
    await recharger();
    setOccupe(false);
  }

  return { menu, occupe, recharger, changer };
}
