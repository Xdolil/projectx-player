// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  useInfos : ouvre la vidéo et suit son état (position, durée…).
//   - ouverture au montage, fermeture au démontage ;
//   - infos 4 fois par seconde, stats du torrent toutes les 2 secondes ;
//   - reprise à la position sauvée, sauvegarde de la progression ;
//   - réparation automatique : si le réseau lâche (torrent qui rame →
//     « timeout »), on rouvre la vidéo à la même seconde, 5 fois max.
// =====================================================================
import { RefObject, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { t } from "../lib/i18n";
import { formaterTemps } from "../lib/memoire";
import type { InfosVideo, PropsLecteur, StatsTorrent } from "./types";
import { volumeSauve } from "./useVolume";

export type RefInfos = RefObject<{ infos: InfosVideo | null; recu: number }>;

export function useInfos(props: PropsLecteur, zone: RefObject<HTMLDivElement | null>, montrerBulle: (t: string) => void) {
  const { source, mode, positionDepart, onProgression } = props;
  const [infos, setInfos] = useState<InfosVideo | null>(null);
  const [erreur, setErreur] = useState("");
  const [stats, setStats] = useState<StatsTorrent | null>(null);
  const infosRef = useRef<{ infos: InfosVideo | null; recu: number }>({ infos: null, recu: 0 });

  // Ouverture (avec le volume retenu) et fermeture.
  const ouvrir = () => {
    const z = zone.current;
    const ratio = window.devicePixelRatio || 1;
    const { volume, muet } = volumeSauve();
    setErreur("");
    return invoke("ouvrir_video", {
      source,
      largeur: Math.round((z?.clientWidth ?? 1280) * ratio),
      hauteur: Math.round((z?.clientHeight ?? 720) * ratio),
      volume,
      muet,
    }).catch((e) => setErreur(String(e)));
  };
  useEffect(() => {
    ouvrir();
    essais.current = 0;
    return () => {
      invoke("fermer_video");
    };
  }, [source]);

  // État de la lecture, 4 fois par seconde.
  useEffect(() => {
    const minuteur = setInterval(() => {
      invoke<InfosVideo>("infos_video")
        .then((i) => {
          infosRef.current = { infos: i, recu: performance.now() };
          setInfos(i);
        })
        .catch(() => {});
    }, 250);
    return () => clearInterval(minuteur);
  }, []);

  // Statistiques du torrent (vitesse, pairs, progression).
  useEffect(() => {
    if (mode !== "torrent") return;
    const lire = () => invoke<StatsTorrent | null>("stats_torrent", { url: source }).then(setStats).catch(() => {});
    lire();
    const minuteur = setInterval(lire, 2000);
    return () => clearInterval(minuteur);
  }, [source, mode]);

  // Reprise : dès que la vidéo joue, on saute à la position voulue (une seule fois).
  const allerA = useRef<number | null>(positionDepart ?? null);
  const dernierePosition = useRef(0);
  useEffect(() => {
    if (infos?.etat === "lecture" && infos.position > 1) dernierePosition.current = infos.position;
    const cible = allerA.current;
    if (!cible || !infos?.duree || infos.etat !== "lecture") return;
    allerA.current = null;
    invoke("aller_a", { secondes: cible });
    montrerBulle(`${t("lecteur.reprise")} ${formaterTemps(cible)}`);
  }, [infos]);

  // Réparation : le torrent n'a rien envoyé pendant 30 s, le lecteur a abandonné.
  // On laisse 3 s au torrent pour rattraper, puis on rouvre à la même seconde.
  const essais = useRef(0);
  const [reprise, setReprise] = useState(false);
  useEffect(() => {
    const e = infos?.erreur ?? "";
    const reseau = /timeout|http|stream|connect|I\/O/i.test(e);
    if (!e || !reseau || mode === "fichier" || reprise || essais.current >= 5) return;
    essais.current += 1;
    setReprise(true);
    montrerBulle(`⏳ ${t("lecteur.repriseAuto")} (${essais.current}/5)`);
    allerA.current = dernierePosition.current || allerA.current;
    setTimeout(() => ouvrir().finally(() => setReprise(false)), 3000);
  }, [infos?.erreur]);

  // Toutes les 5 secondes, la position pour l'historique (pas pour un direct).
  const derniereSauvegarde = useRef(0);
  useEffect(() => {
    if (!infos || !onProgression || infos.etat !== "lecture" || infos.en_direct) return;
    if (Date.now() - derniereSauvegarde.current < 5000) return;
    derniereSauvegarde.current = Date.now();
    onProgression(infos.position, infos.duree ?? 0);
  }, [infos]);

  // La zone change de taille (plein écran…) : images à la bonne taille.
  useEffect(() => {
    const z = zone.current;
    if (!z) return;
    let attente: number | undefined;
    const observateur = new ResizeObserver(() => {
      clearTimeout(attente);
      attente = window.setTimeout(() => {
        const ratio = window.devicePixelRatio || 1;
        invoke("taille_affichage", { largeur: Math.round(z.clientWidth * ratio), hauteur: Math.round(z.clientHeight * ratio) });
      }, 200);
    });
    observateur.observe(z);
    return () => observateur.disconnect();
  }, []);

  return { infos, infosRef, erreur, setErreur, stats, reprise };
}
