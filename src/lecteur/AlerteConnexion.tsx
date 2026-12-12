// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  AlerteConnexion : prévient AVANT que le film ne coupe.
//   🐢 lente    : on reçoit moins vite que ce que le film demande
//                 (débit du film = taille du fichier ÷ durée) ;
//   🚫 sans pair : plus personne n'envoie le film ;
//   📶 coupures : la vidéo s'est arrêtée pour charger 2 fois en 1 minute ;
//   ⏳ bloqué   : toujours rien à l'écran après 30 secondes.
//  Chaque alerte peut être fermée (✕) : elle ne revient plus pour ce film.
// =====================================================================
import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import Icone from "../components/Icone";
import { t } from "../lib/i18n";
import type { InfosVideo, StatsTorrent } from "./types";

type Genre = "lente" | "sansPair" | "coupures" | "bloque";
const MO = 1024 * 1024;

type Props = { source: string; infos: InfosVideo | null; stats: StatsTorrent | null; images: number };

export default function AlerteConnexion({ source, infos, stats, images }: Props) {
  const [alerte, setAlerte] = useState<{ genre: Genre; texte: string } | null>(null);
  const fermees = useRef(new Set<Genre>());
  const vitesses = useRef<number[]>([]);
  const sansPair = useRef(0);
  const dernieres = useRef<StatsTorrent | null>(null);
  const coupures = useRef<number[]>([]);
  const etatAvant = useRef<string | undefined>(undefined);
  const debut = useRef(Date.now());

  // Nouveau film : on oublie tout.
  useEffect(() => {
    fermees.current.clear();
    vitesses.current = [];
    sansPair.current = 0;
    coupures.current = [];
    debut.current = Date.now();
    setAlerte(null);
  }, [source]);

  // Les coupures : chaque passage de « lecture » à « mise en mémoire ».
  useEffect(() => {
    const etat = infos?.etat;
    if (etat === "mise en mémoire" && etatAvant.current === "lecture") {
      coupures.current = [...coupures.current.filter((d) => Date.now() - d < 60_000), Date.now()];
    }
    etatAvant.current = etat;
  }, [infos?.etat]);

  // Le bilan, toutes les 2 secondes (au rythme des statistiques du torrent).
  useEffect(() => {
    const choisir = (): { genre: Genre; texte: string } | null => {
      if (stats && !stats.termine) {
        if (stats !== dernieres.current) {
          dernieres.current = stats; // une mesure compte une seule fois
          vitesses.current = [...vitesses.current.slice(-4), stats.vitesse_mbps];
          sansPair.current = stats.pairs === 0 ? sansPair.current + 1 : 0;
        }
        if (sansPair.current >= 3) return { genre: "sansPair", texte: t("alerte.sansPair") };
        const recu = vitesses.current.reduce((a, b) => a + b, 0) / vitesses.current.length;
        const demande = infos?.duree ? stats.taille / infos.duree / MO : 0;
        if (vitesses.current.length >= 5 && demande > 0 && recu < demande) {
          return { genre: "lente", texte: t("alerte.lente").replace("{recu}", recu.toFixed(1)).replace("{demande}", demande.toFixed(1)) };
        }
      }
      if (coupures.current.filter((d) => Date.now() - d < 60_000).length >= 2) return { genre: "coupures", texte: t("alerte.coupures") };
      const attend = !infos || infos.etat === "chargement" || infos.etat === "mise en mémoire";
      if (attend && images === 0 && Date.now() - debut.current > 30_000 && !infos?.erreur) return { genre: "bloque", texte: t("alerte.bloque") };
      return null;
    };
    const a = choisir();
    setAlerte(a && !fermees.current.has(a.genre) ? a : null);
  }, [stats, images, infos?.duree, infos?.erreur, infos?.etat]);

  if (!alerte) return null;
  const fermer = () => {
    fermees.current.add(alerte.genre);
    setAlerte(null);
  };
  return (
    <div className="alerte-connexion" role="alert" onClick={(e) => e.stopPropagation()}>
      <span>{alerte.texte}</span>
      {(alerte.genre === "lente" || alerte.genre === "coupures") && infos?.etat === "lecture" && (
        <button className="bouton bouton-orange petit" onClick={() => invoke("lecture_pause")}>{t("alerte.avance")}</button>
      )}
      <button className="bouton-icone" title="OK" onClick={fermer}><Icone nom="fermer" taille={14} /></button>
    </div>
  );
}
