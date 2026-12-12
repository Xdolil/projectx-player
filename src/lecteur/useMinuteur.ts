// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  useMinuteur : le minuteur de sommeil.
//   - préréglages (15 / 30 / 45 / 60 / 90 min, fin de l'épisode) ;
//   - durée PERSONNALISABLE à la minute près via `definir(minutes)` ;
//   - arrêt / pause automatique de la lecture à la fin ; `arreter()`.
// =====================================================================
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { t } from "../lib/i18n";
import type { RefInfos } from "./useInfos";

type Minuteur = { choix: number | "fin"; fin: number } | null;
const CHOIX: (number | "fin" | null)[] = [15, 30, 45, 60, 90, "fin", null];
/** Choix proposés (minutes) dans le menu déroulant. */
export const MINUTES_MINUTEUR = [5, 10, 15, 20, 30, 45, 60, 90, 120];

export function useMinuteur(infosRef: RefInfos, montrerBulle: (t: string) => void) {
  const [minuteur, setMinuteur] = useState<Minuteur>(null);
  const [maintenant, setMaintenant] = useState(Date.now());

  useEffect(() => {
    if (!minuteur) return;
    const tic = setInterval(() => {
      setMaintenant(Date.now());
      if (minuteur.choix !== "fin" && Date.now() >= minuteur.fin) {
        if (infosRef.current.infos?.etat === "lecture") invoke("lecture_pause");
        montrerBulle(`😴 ${t("lecteur.minuteurNuit")}`);
        setMinuteur(null);
      }
    }, 1000);
    return () => clearInterval(tic);
  }, [minuteur]);

  const changer = () => {
    const suivant = CHOIX[(CHOIX.indexOf(minuteur?.choix ?? null) + 1) % CHOIX.length];
    if (suivant === null) {
      setMinuteur(null);
      montrerBulle(`😴 ${t("lecteur.minuteur")} : OFF`);
    } else {
      setMinuteur({ choix: suivant, fin: suivant === "fin" ? 0 : Date.now() + suivant * 60000 });
      montrerBulle(`😴 ${suivant === "fin" ? `⏹ ${t("lecteur.minuteurFinEpisode")}` : `${suivant} min`}`);
    }
  };

  /** Durée personnalisée, en minutes (nombre quelconque > 0). */
  const definir = (minutes: number) => {
    if (!Number.isFinite(minutes) || minutes <= 0) return;
    const m = Math.max(1, Math.round(minutes));
    setMinuteur({ choix: m, fin: Date.now() + m * 60000 });
    montrerBulle(`😴 ${m} min`);
  };

  /** Arrêt sur fin d'épisode (séries). */
  const definirFinEpisode = () => {
    setMinuteur({ choix: "fin", fin: 0 });
    montrerBulle(`😴 ${t("lecteur.minuteurFinEpisode")}`);
  };

  const libelle = minuteur ? (minuteur.choix === "fin" ? "⏹" : `${Math.max(1, Math.ceil((minuteur.fin - maintenant) / 60000))}′`) : "😴";
  return {
    actif: !!minuteur, finEpisode: minuteur?.choix === "fin", libelle, changer, definir, definirFinEpisode, arreter: () => setMinuteur(null),
    /** Choix actuel : minutes, "fin" (fin d'épisode), ou null (off). */
    choix: minuteur?.choix ?? null,
    resteMinutes: minuteur && minuteur.choix !== "fin" ? Math.max(1, Math.ceil((minuteur.fin - maintenant) / 60000)) : null,
  };
}
