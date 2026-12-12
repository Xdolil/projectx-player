// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  useInterface : les petits comportements de l'interface du lecteur
//   - la bulle d'information (« ⏩ +10 s », « 🔊 80 % »…), 1,1 seconde ;
//   - les contrôles qui disparaissent quand la souris ne bouge plus ;
//   - l'indice « ☰ Playlist : P » quand un panneau est disponible.
// =====================================================================
import { useCallback, useEffect, useState } from "react";
import { t } from "../lib/i18n";

export function useInterface(source: string, panneau?: "episodes" | "playlist") {
  const [bulle, setBulle] = useState<{ texte: string; n: number } | null>(null);
  const [inactif, setInactif] = useState(false);
  const montrerBulle = useCallback((texte: string) => setBulle({ texte, n: Date.now() }), []);

  useEffect(() => {
    if (!bulle) return;
    const minuterie = setTimeout(() => setBulle(null), 1100);
    return () => clearTimeout(minuterie);
  }, [bulle]);

  useEffect(() => {
    let minuterie = window.setTimeout(() => setInactif(true), 2500);
    const bouger = () => {
      setInactif(false);
      clearTimeout(minuterie);
      minuterie = window.setTimeout(() => setInactif(true), 2500);
    };
    window.addEventListener("mousemove", bouger);
    return () => {
      window.removeEventListener("mousemove", bouger);
      clearTimeout(minuterie);
    };
  }, []);

  useEffect(() => {
    if (!panneau) return;
    const indice = setTimeout(() => montrerBulle(`☰ ${panneau === "playlist" ? "Playlist" : t("lecteur.episodes")} : P`), 1800);
    return () => clearTimeout(indice);
  }, [source]);

  return { bulle, montrerBulle, inactif };
}
