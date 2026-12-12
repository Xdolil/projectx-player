// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  LecteurVideo : le lecteur plein écran. Ce fichier ASSEMBLE les morceaux
//  (hooks use…, BarreHaut, Controles, MenuLecteur, Panneau, Superpositions).
// =====================================================================
import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { t } from "../lib/i18n";
import BarreHaut from "./BarreHaut";
import Controles from "./Controles";
import MenuLecteur from "./menu/MenuLecteur";
import type { Onglet } from "./menu/types";
import { Panneau } from "./PanneauLecteur";
import { Aide, CarteSuivant, Reperes, SousTitres } from "./Superpositions";
import type { PropsLecteur } from "./types";
import { useImages } from "./useImages";
import AlerteConnexion from "./AlerteConnexion";
import { useInterface } from "./useInterface";
import { useInfos } from "./useInfos";
import { useMinuteur } from "./useMinuteur";
import { usePistes } from "./usePistes";
import { useRaccourcis } from "./useRaccourcis";
import { useReperes, zapper } from "./useReperes";
import { useSousTitres } from "./useSousTitres";
import { useVolume } from "./useVolume";

export type { DonneesPanneau } from "./types";

export default function LecteurVideo(props: PropsLecteur) {
  const { source, suivant, panneau, serieId, onFermer } = props;
  const zone = useRef<HTMLDivElement>(null);
  const images = useRef<HTMLDivElement>(null);
  const { bulle, montrerBulle, inactif } = useInterface(source, panneau?.mode);
  const [onglet, setOnglet] = useState<Onglet | null>(null);
  const [panneauOuvert, setPanneauOuvert] = useState(false);
  const [aide, setAide] = useState(false);
  const [suivantAnnule, setSuivantAnnule] = useState(false);

  const bilan = useImages(images, source);
  const { infos, infosRef, erreur, stats, reprise } = useInfos(props, zone, montrerBulle);
  const volume = useVolume(montrerBulle);
  const minuteur = useMinuteur(infosRef, montrerBulle);
  const reperes = useReperes(serieId, infosRef, montrerBulle);
  const pistes = usePistes(infos?.etat, montrerBulle);
  const { menu, occupe } = pistes;
  const st = useSousTitres({ props, infosRef, menu, rechargerMenu: pistes.recharger, montrerBulle });
  const changerPistes = (audio: number | null, hauteur: number | null, texte: string) =>
    pistes.changer(audio, hauteur, st.choix.genre === "integre" ? st.choix.index : null, texte);

  const pleinEcran = () => (document.fullscreenElement ? document.exitFullscreen() : zone.current?.requestFullscreen());
  const ouvrirMenu = (o: Onglet) => setOnglet((actuel) => (actuel === o ? null : o));

  useRaccourcis({
    pause: () => {
      invoke("lecture_pause");
      montrerBulle(infosRef.current.infos?.etat === "lecture" ? "⏸" : "▶");
    },
    sauter: (s) => {
      const i = infosRef.current.infos;
      if (!i || i.en_direct) return;
      invoke("aller_a", { secondes: Math.max(0, i.position + s) });
      montrerBulle(s > 0 ? `⏩ +${s} s` : `⏪ ${s} s`);
    },
    volume: (d) => volume.regler(volume.volume + d, true),
    muet: volume.basculerMuet,
    pleinEcran,
    sousTitres: st.basculer,
    decalerSousTitres: st.decaler,
    suivant: suivant?.lancer,
    panneau: panneau ? () => setPanneauOuvert((o) => !o) : undefined,
    passerIntro: serieId ? reperes.passerIntro : undefined,
    zapper: (sens) => zapper(panneau, sens),
    aide: () => setAide((a) => !a),
    echap: () => (onglet ? setOnglet(null) : aide ? setAide(false) : !document.fullscreenElement && onFermer()),
  });

  // Épisode suivant : carte au début du générique (ou 20 s avant la fin), lancement à la fin.
  const duree = infos?.duree ?? 0;
  const reste = suivant && duree > 60 ? Math.ceil(duree - (infos?.position ?? 0)) : null;
  const montrerSuivant = !!suivant && !suivantAnnule && !minuteur.finEpisode && reste !== null && reste <= reperes.seuilSuivant;
  useEffect(() => {
    if (infos?.etat !== "fin") return;
    if (minuteur.finEpisode) {
      montrerBulle("😴 Bonne nuit !");
      minuteur.arreter();
    } else if (suivant && !suivantAnnule) suivant.lancer();
  }, [infos?.etat]);

  const enLecture = infos?.etat === "lecture" || infos?.etat === "mise en mémoire";
  const message = erreur || (reprise ? "" : infos?.erreur);
  const chargement = !message && (reprise || !infos || infos.etat === "chargement" || infos.etat === "mise en mémoire");
  const cache = inactif && enLecture && !onglet && !panneauOuvert;

  return (
    <div
      className={`lecteur ${cache ? "inactif" : ""} ${panneauOuvert ? "panneau-ouvert" : ""}`}
      ref={zone}
      onDoubleClick={pleinEcran}
      onWheel={volume.molette}
      style={{ "--ambiance": bilan.ambiance } as React.CSSProperties}
    >
      <div className="lecteur-images" ref={images} onClick={() => (onglet ? setOnglet(null) : invoke("lecture_pause"))} />
      <SousTitres lignes={st.lignes} style={st.style} controlesVisibles={!cache} />
      {chargement && (
        <div className="lecteur-message">
          <div className="spinner" />
          {occupe ? t("menu.changement") : t("lecteur.chargement")}
          {stats && <small>{stats.pairs} {t("fiche.seeders")} · {stats.vitesse_mbps.toFixed(1)} Mo/s</small>}
        </div>
      )}
      {message && <div className="lecteur-message erreur">{message}</div>}
      {bulle && <div className="bulle-osd" key={bulle.n}>{bulle.texte}</div>}
      <AlerteConnexion source={source} infos={infos} stats={stats} images={bilan.ips} />

      <BarreHaut titre={props.titre} sousTitre={props.sousTitre} mode={props.mode} infos={infos} stats={stats} onFermer={onFermer} />
      <Controles
        infos={infos} stats={stats} bilan={bilan} volume={volume} minuteur={minuteur}
        sousTitresActifs={st.choix.genre !== "aucun"} playlist={panneau?.mode === "playlist"} aSuivant={!!suivant}
        aPanneau={!!panneau} panneauOuvert={panneauOuvert} onZapper={(s) => zapper(panneau, s)} onSuivant={() => suivant?.lancer()}
        onMenu={ouvrirMenu} onPanneau={() => setPanneauOuvert((o) => !o)} onAide={() => setAide(true)} onPleinEcran={pleinEcran}
      />

      {onglet && (
        <MenuLecteur
          onglet={onglet} setOnglet={setOnglet} menu={menu} occupe={occupe} distants={st.distants} choix={st.choix} onChoisir={(c) => st.choisir(c)}
          decalage={st.decalage} onDecaler={st.decaler} onDecalage={st.setDecalage} style={st.style} onStyle={st.setStyle}
          onAudio={(i) => changerPistes(i, menu?.hauteur ?? null, `🔊 ${i + 1}`)}
          onLangueHls={(i) => invoke("choisir_langue_hls", { index: i }).then(() => montrerBulle("🔊"))}
          onQualite={(h) => changerPistes(menu?.audio ?? null, h, h ? `🎚 ${h}p` : "🎚 Original")}
          onVariante={(i) => invoke("choisir_variante", { index: i }).then(() => setTimeout(pistes.recharger, 1500))}
          onFermer={() => setOnglet(null)}
        />
      )}
      {reperes.intro(infos) && (
        <button className="bouton bouton-orange bouton-passer-intro" onClick={(e) => { e.stopPropagation(); reperes.passerIntro(); }}>
          {t("lecteur.passerIntro")}
        </button>
      )}
      {panneauOuvert && panneau && (
        <>
          <Panneau donnees={panneau} onFermer={() => setPanneauOuvert(false)} />
          {serieId && <Reperes onIntro={reperes.marquerIntro} onGenerique={reperes.marquerGenerique} />}
        </>
      )}
      {montrerSuivant && suivant && (
        <CarteSuivant titre={suivant.titre} reste={reste ?? 0} seuil={reperes.seuilSuivant} onLancer={suivant.lancer} onAnnuler={() => setSuivantAnnule(true)} />
      )}
      {aide && <Aide onFermer={() => setAide(false)} />}
    </div>
  );
}
