// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  useImages : branche le Worker de dessin sur la zone vidéo.
//
//  Le canvas est créé ICI (et pas dans le JSX) : un canvas ne peut être
//  confié qu'une seule fois à un Worker (transferControlToOffscreen). En
//  le recréant à chaque montage, React (StrictMode) peut monter/démonter
//  sans erreur.
// =====================================================================
import { RefObject, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

export type BilanImages = { ips: number; ko: number; ambiance: string };

export function useImages(conteneur: RefObject<HTMLDivElement | null>, source: string): BilanImages {
  const [bilan, setBilan] = useState<BilanImages>({ ips: 0, ko: 0, ambiance: "0,0,0" });

  useEffect(() => {
    const zone = conteneur.current;
    if (!zone) return;
    const canvas = document.createElement("canvas");
    canvas.className = "lecteur-image";
    zone.appendChild(canvas);
    const worker = new Worker(new URL("./images.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<BilanImages>) => setBilan(e.data);

    let annule = false;
    invoke<number>("port_images").then((port) => {
      if (annule) return;
      const horsEcran = canvas.transferControlToOffscreen();
      worker.postMessage({ genre: "demarrer", canvas: horsEcran, port }, [horsEcran]);
    });

    return () => {
      annule = true;
      worker.postMessage({ genre: "arreter" });
      setTimeout(() => worker.terminate(), 200);
      canvas.remove();
    };
  }, [source]);

  return bilan;
}
