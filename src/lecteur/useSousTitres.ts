// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  useSousTitres : quels sous-titres afficher, et quand.
//  Sources : pistes intégrées (via ffmpeg), addons (OpenSubtitles),
//  fichier .srt/.vtt glissé sur la fenêtre. Réglages : décalage (avance /
//  retard, au dixième de seconde) et style (voir styleSousTitres.ts).
// =====================================================================
import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Replique, lireSousTitres, nomLangue, repliquesA } from "../lib/sousTitres";
import { cle } from "../lib/stockage";
import type { ChoixSousTitre, MenuPistes, SousTitreDistant } from "./menu/types";
import { StyleSousTitres, enregistrerStyle, lireStyle } from "./styleSousTitres";
import type { RefInfos } from "./useInfos";
import type { PropsLecteur } from "./types";

const CLE_LANGUE = cle("langue_sous_titres");

type Options = {
  props: PropsLecteur;
  infosRef: RefInfos;
  menu: MenuPistes | null;
  rechargerMenu: () => void;
  montrerBulle: (t: string) => void;
};

export function useSousTitres({ props, infosRef, menu, rechargerMenu, montrerBulle }: Options) {
  const [choix, setChoix] = useState<ChoixSousTitre>({ genre: "aucun" });
  const [distants, setDistants] = useState<SousTitreDistant[] | null>(null);
  const [repliques, setRepliques] = useState<Replique[]>([]);
  const [decalage, setDecalage] = useState(0);
  const [style, setStyleEtat] = useState<StyleSousTitres>(lireStyle);
  const [lignes, setLignes] = useState<string[]>([]);
  const dernierChoix = useRef<ChoixSousTitre>({ genre: "aucun" });

  const setStyle = (s: StyleSousTitres) => {
    setStyleEtat(s);
    enregistrerStyle(s);
  };

  async function choisir(c: ChoixSousTitre, annoncer = true) {
    const avant = choix;
    setChoix(c);
    if (c.genre !== "aucun") dernierChoix.current = c;
    if (c.genre === "distant") {
      localStorage.setItem(CLE_LANGUE, c.langue);
      setRepliques([]);
      try {
        setRepliques(lireSousTitres(await invoke<string>("telecharger_sous_titres", { url: c.url })));
        if (annoncer) montrerBulle(`💬 ${nomLangue(c.langue)}`);
      } catch {
        montrerBulle("❌ Sous-titres injoignables");
      }
    } else if (c.genre === "aucun") {
      localStorage.removeItem(CLE_LANGUE);
      setRepliques([]);
      if (annoncer) montrerBulle("💬 OFF");
    }
    // Les sous-titres intégrés passent par ffmpeg : on rouvre la vidéo avec la piste.
    const integreAvant = avant.genre === "integre" ? avant.index : null;
    const integreApres = c.genre === "integre" ? c.index : null;
    if (integreAvant !== integreApres) {
      setRepliques([]);
      await invoke("choisir_pistes", { audio: menu?.audio ?? null, hauteur: menu?.hauteur ?? null, sousTitre: integreApres }).catch((e) =>
        montrerBulle("❌ " + String(e)),
      );
      rechargerMenu();
    }
  }

  const basculer = () => choisir(choix.genre === "aucun" ? dernierChoix.current : { genre: "aucun" });

  const decaler = (d: number) =>
    setDecalage((avant) => {
      const v = Math.round((avant + d) * 10) / 10;
      montrerBulle(`💬 ${v > 0 ? "+" : ""}${v.toFixed(1)} s`);
      return v;
    });

  // Sous-titres des addons (OpenSubtitles…) ; langue préférée chargée tout de suite.
  useEffect(() => {
    if (!props.idSousTitres) return setDistants([]);
    invoke<SousTitreDistant[]>("sous_titres_stremio", props.idSousTitres)
      .then((liste) => {
        setDistants(liste);
        const trouve = liste.find((s) => s.langue === localStorage.getItem(CLE_LANGUE));
        if (trouve) choisir({ genre: "distant", url: trouve.url, langue: trouve.langue }, false);
      })
      .catch(() => setDistants([]));
  }, [props.idSousTitres?.id]);

  // Sous-titres intégrés : le fichier grandit pendant la lecture, on le relit.
  useEffect(() => {
    if (choix.genre !== "integre") return;
    const lire = () =>
      invoke<string | null>("sous_titres_integres").then((texte) => {
        if (!texte) return;
        const d = infosRef.current.infos?.decalage ?? 0;
        setRepliques(lireSousTitres(texte).map((r) => ({ ...r, debut: r.debut + d, fin: r.fin + d })));
      });
    lire();
    const minuteur = setInterval(lire, 2000);
    return () => clearInterval(minuteur);
  }, [choix]);

  // Un .srt glissé sur la fenêtre
  useEffect(() => {
    if (!props.sousTitresDeposes) return;
    setChoix({ genre: "fichier", nom: props.sousTitresDeposes.nom });
    setRepliques(lireSousTitres(props.sousTitresDeposes.texte));
    montrerBulle(`📄 ${props.sousTitresDeposes.nom}`);
  }, [props.sousTitresDeposes]);

  // La phrase à afficher, calée finement (on extrapole entre deux infos).
  useEffect(() => {
    if (!repliques.length) return setLignes([]);
    const minuteur = setInterval(() => {
      const { infos: i, recu } = infosRef.current;
      if (!i) return;
      const t = i.position + (i.etat === "lecture" ? (performance.now() - recu) / 1000 : 0) - decalage;
      const nouvelles = repliquesA(repliques, t);
      setLignes((avant) => (avant.join("\n") === nouvelles.join("\n") ? avant : nouvelles));
    }, 80);
    return () => clearInterval(minuteur);
  }, [repliques, decalage]);

  return { choix, distants, lignes, decalage, setDecalage, decaler, style, setStyle, choisir, basculer };
}
