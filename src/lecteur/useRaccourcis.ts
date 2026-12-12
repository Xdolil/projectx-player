// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  useRaccourcis : les touches du clavier pendant la lecture.
//  Les actions sont passées dans un objet "à jour" (ref) : l'écouteur
//  n'est installé qu'une fois, au lieu d'être recréé à chaque rendu.
// =====================================================================
import { useEffect, useRef } from "react";

export type Actions = {
  pause: () => void;
  sauter: (secondes: number) => void;
  volume: (delta: number) => void;
  muet: () => void;
  pleinEcran: () => void;
  sousTitres: () => void;
  decalerSousTitres: (d: number) => void;
  suivant?: () => void;
  panneau?: () => void;
  passerIntro?: () => void;
  zapper: (sens: number) => void;
  aide: () => void;
  echap: () => void;
};

export function useRaccourcis(actions: Actions) {
  const ref = useRef(actions);
  ref.current = actions;

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      const cible = e.target as HTMLElement;
      if (cible.tagName === "INPUT" && (cible as HTMLInputElement).type !== "range") return;
      if (cible.tagName === "SELECT" || cible.tagName === "TEXTAREA") return;
      const a = ref.current;
      const geres: Record<string, () => void> = {
        Space: a.pause,
        KeyK: a.pause,
        ArrowRight: () => a.sauter(e.shiftKey ? 60 : 10),
        ArrowLeft: () => a.sauter(e.shiftKey ? -60 : -10),
        KeyL: () => a.sauter(30),
        KeyJ: () => a.sauter(-30),
        ArrowUp: () => a.volume(0.05),
        ArrowDown: () => a.volume(-0.05),
        KeyM: a.muet,
        KeyF: a.pleinEcran,
        KeyS: a.sousTitres,
        KeyG: () => a.decalerSousTitres(-0.1),
        KeyH: () => a.decalerSousTitres(0.1),
        KeyN: () => a.suivant?.(),
        KeyP: () => a.panneau?.(),
        KeyI: () => a.passerIntro?.(),
        PageUp: () => a.zapper(-1),
        PageDown: () => a.zapper(1),
        Escape: a.echap,
      };
      const action = geres[e.code] ?? (e.key === "?" ? a.aide : undefined);
      if (!action) return;
      e.preventDefault();
      action();
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, []);
}
