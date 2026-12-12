// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  useLecture : la vidéo en cours et la fenêtre de démarrage.
//   lire()     → ouvre le lecteur sur une adresse prête ;
//   demarrer() → affiche la progression (pairs, préchargement) pendant
//                qu'une source se prépare, puis lit ;
//   fermer()   → ferme le lecteur ; le torrent s'arrête de télécharger.
// =====================================================================
import { useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { appliquerCache } from "../lib/reglages";
import type { Pret, Progression } from "../lib/demarrage";
import { ModeLecture, Relance, positionSauvee } from "../lib/memoire";
import type { Demarrage, EnLecture, InfosSansSource } from "./types";

export function useLecture() {
  const [enLecture, setEnLecture] = useState<EnLecture | null>(null);
  const [demarrage, setDemarrage] = useState<Demarrage | null>(null);
  const [sousTitresDeposes, setSousTitresDeposes] = useState<{ nom: string; texte: string } | null>(null);
  const jeton = useRef(0);
  /** La source qui a vraiment marché (plan B), pour l'historique. */
  const relanceReelle = useRef<Relance | null>(null);
  const enLectureRef = useRef<EnLecture | null>(null);
  enLectureRef.current = enLecture;

  function lire(source: string, mode: ModeLecture, infos: InfosSansSource) {
    setSousTitresDeposes(null);
    if (mode === "torrent") invoke("marquer_lecture", { url: source }).catch(() => {});
    setEnLecture({ ...infos, source, mode, positionDepart: positionSauvee(infos.cle) });
  }

  /** Les autres torrents s'arrêtent de télécharger, le cache reste sous sa limite. */
  const ranger = (sauf: string | null) =>
    invoke("pause_inactifs", { saufUrl: sauf })
      .catch(() => {})
      .finally(() => appliquerCache(sauf).catch(() => {}));

  function fermer() {
    setEnLecture(null);
    ranger(null);
  }

  async function demarrer(titreFenetre: string, appel: (p: (pr: Progression) => void) => Promise<Pret>, infos: InfosSansSource) {
    const monJeton = ++jeton.current;
    setDemarrage({ titre: titreFenetre, progression: null, erreur: null });
    try {
      const pret = await appel((progression) => {
        if (jeton.current === monJeton) setDemarrage((d) => d && { ...d, progression });
      });
      if (jeton.current !== monJeton) return; // annulé entre-temps
      setDemarrage(null);
      const titre = infos.titre === "Torrent" && pret.nom ? pret.nom : infos.titre;
      const relance = relanceReelle.current ?? infos.relance;
      relanceReelle.current = null;
      lire(pret.url, pret.mode ?? "torrent", { ...infos, titre, relance });
      ranger(pret.url); // APRÈS le démarrage, et jamais sur le film qu'on lance
    } catch (e) {
      if (jeton.current === monJeton) setDemarrage((d) => d && { ...d, erreur: String(e) });
    }
  }

  const annulerDemarrage = () => {
    jeton.current++;
    setDemarrage(null);
  };

  const erreur = (titre: string, message: string) => setDemarrage({ titre, progression: null, erreur: message });

  return {
    enLecture, enLectureRef, demarrage, setDemarrage, sousTitresDeposes, setSousTitresDeposes,
    jeton, relanceReelle, lire, fermer, demarrer, annulerDemarrage, erreur,
  };
}

export type Lecture = ReturnType<typeof useLecture>;
