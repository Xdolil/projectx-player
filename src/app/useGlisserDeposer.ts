// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  useGlisserDeposer : un fichier lâché n'importe où sur la fenêtre
//   .srt / .vtt (pendant la lecture) → sous-titres
//   .m3u / .m3u8 → playlist · .torrent → torrent · vidéo → lecture
// =====================================================================
import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { EXTENSIONS_PLAYLIST, EXTENSIONS_SOUS_TITRES, EXTENSIONS_VIDEO } from "./types";
import type { Lecture } from "./useLecture";
import type { Sources } from "./useSources";

export function useGlisserDeposer(lecture: Lecture, sources: Sources) {
  const [glisse, setGlisse] = useState(false);
  // Les fonctions changent à chaque rendu : on garde toujours les dernières.
  const ref = useRef({ lecture, sources });
  ref.current = { lecture, sources };

  useEffect(() => {
    const arret = getCurrentWebview().onDragDropEvent((evenement) => {
      const p = evenement.payload;
      if (p.type === "enter" || p.type === "over") return setGlisse(true);
      if (p.type === "leave") return setGlisse(false);
      setGlisse(false);
      const chemin = p.paths[0];
      if (!chemin) return;
      const { lecture: l, sources: s } = ref.current;
      const nom = chemin.split(/[\\/]/).pop() ?? "Vidéo";
      if (EXTENSIONS_SOUS_TITRES.test(chemin) && l.enLectureRef.current) {
        invoke<string>("lire_fichier_texte", { chemin }).then((texte) => l.setSousTitresDeposes({ nom, texte }));
      } else if (EXTENSIONS_PLAYLIST.test(chemin)) {
        invoke<string>("lire_fichier_texte", { chemin }).then((texte) => s.m3u(texte, nom, chemin));
      } else if (chemin.toLowerCase().endsWith(".torrent")) {
        s.torrent(chemin, nom.replace(/\.torrent$/i, ""));
      } else if (EXTENSIONS_VIDEO.test(chemin)) {
        l.lire(chemin, "fichier", { titre: nom, cle: `fichier:${chemin}`, relance: { genre: "direct", source: chemin, mode: "fichier" } });
      }
    });
    return () => {
      arret.then((f) => f());
    };
  }, []);

  return glisse;
}
