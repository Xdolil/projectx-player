// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  reglages.ts : les réglages gardés dans l'app (localStorage) et envoyés
//  à Rust au démarrage et à chaque changement.
// =====================================================================
import { invoke } from "@tauri-apps/api/core";
import { modeLentActif } from "./connexion";

export type ReglagesVideo = {
  compression: boolean;
  qualite_jpeg: number;
  hauteur_max: number;
  transcodage: "auto" | "toujours" | "jamais";
  hauteur_transcodage: number;
};

const PAR_DEFAUT: ReglagesVideo = { compression: true, qualite_jpeg: 82, hauteur_max: 0, transcodage: "auto", hauteur_transcodage: 720 };

export function chargerReglages(): ReglagesVideo {
  try {
    return { ...PAR_DEFAUT, ...JSON.parse(localStorage.getItem("reglages") ?? "{}") };
  } catch {
    return PAR_DEFAUT;
  }
}

export function appliquerReglages(r: ReglagesVideo) {
  localStorage.setItem("reglages", JSON.stringify(r));
  return invoke("appliquer_reglages", { reglages: r });
}

/** Taille maximale du cache de streaming, en Go (0 = tout supprimer après la lecture). 2 Go par défaut, comme Stremio. */
export function limiteCacheGo(): number {
  const v = localStorage.getItem("cache_limite_go");
  return v === null ? 2 : Number(v);
}

/** Tampon préchargé au démarrage, en Mo (plus grand = plus fluide sur une connexion faible). */
export function tamponDemarrageMo(): number {
  const v = localStorage.getItem("tampon_mo");
  if (v !== null) return Number(v);
  return modeLentActif() ? 48 : 6; // par défaut : démarrage rapide (6 Mo)
}

/** Politique de cache : suppression des plus anciens au-delà de la limite (sauf `saufUrl`). */
export function appliquerCache(saufUrl: string | null) {
  const go = limiteCacheGo();
  return invoke<number>("nettoyer_cache", { saufUrl, limiteOctets: go === 0 ? null : Math.round(go * 1024 ** 3) });
}
