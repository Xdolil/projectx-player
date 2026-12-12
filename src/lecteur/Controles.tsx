// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Controles : la barre du bas (temps, lecture, volume, menus…).
// =====================================================================
import Icone from "../components/Icone";
import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { t } from "../lib/i18n";
import { formaterTemps } from "../lib/memoire";
import { MINUTES_MINUTEUR } from "./useMinuteur";
import type { BilanImages } from "./useImages";
import type { InfosVideo, StatsTorrent } from "./types";

type Props = {
  infos: InfosVideo | null;
  stats: StatsTorrent | null;
  bilan: BilanImages;
  volume: { volume: number; muet: boolean; regler: (v: number, annoncer?: boolean) => void; basculerMuet: () => void };
  sousTitresActifs: boolean;
  minuteur: {
    actif: boolean; libelle: string; choix: number | "fin" | null;
    changer: () => void; definir: (m: number) => void; definirFinEpisode: () => void; arreter: () => void;
  };
  playlist: boolean;
  aSuivant: boolean;
  aPanneau: boolean;
  panneauOuvert: boolean;
  onZapper: (sens: number) => void;
  onSuivant: () => void;
  onMenu: (o: "sous-titres" | "audio") => void;
  onPanneau: () => void;
  onAide: () => void;
  onPleinEcran: () => void;
};

export default function Controles(p: Props) {
  const [glisse, setGlisse] = useState<number | null>(null);
  const duree = p.infos?.duree ?? 0;
  const position = glisse ?? p.infos?.position ?? 0;
  const enLecture = p.infos?.etat === "lecture" || p.infos?.etat === "mise en mémoire";
  const sauter = (s: number) => p.infos && invoke("aller_a", { secondes: Math.max(0, p.infos.position + s) });
  const volumeAffiche = p.volume.muet ? 0 : p.volume.volume;
  // Minuteur de sommeil : choix dans un menu déroulant (pas de saisie).
  const choixMinuteur = p.minuteur.choix === null ? "off" : p.minuteur.choix === "fin" ? "fin" : String(p.minuteur.choix);
  const changerMinuteur = (v: string) => {
    if (v === "off") p.minuteur.arreter();
    else if (v === "fin") p.minuteur.definirFinEpisode();
    else p.minuteur.definir(Number(v));
  };

  return (
    <div className="lecteur-controles" onClick={(e) => e.stopPropagation()}>
      <div className="barre-temps-zone" hidden={p.infos?.en_direct}>
        {p.stats && <div className="barre-tampon" style={{ width: `${p.stats.progression}%` }} />}
        <input
          className="barre-temps"
          type="range"
          min={0}
          max={duree || 1}
          step={0.1}
          value={position}
          onChange={(e) => setGlisse(Number(e.currentTarget.value))}
          onPointerUp={(e) => {
            invoke("aller_a", { secondes: Number(e.currentTarget.value) });
            setGlisse(null);
          }}
        />
      </div>
      <div className="ligne-controles">
        <button className="bouton-icone" onClick={() => invoke("lecture_pause")} title="Espace"><Icone nom={enLecture ? "pause" : "play"} /></button>
        <button className="bouton-icone" onClick={() => sauter(-10)} title="←"><Icone nom="recul" /></button>
        <button className="bouton-icone" onClick={() => sauter(10)} title="→"><Icone nom="avance" /></button>
        <span className="temps">{p.infos?.en_direct ? `🔴 ${t("lecteur.direct")}` : `${formaterTemps(position)} / ${formaterTemps(duree)}`}</span>
        {p.playlist && (
          <>
            <button className="bouton-icone" onClick={() => p.onZapper(-1)} title="Page ↑"><Icone nom="precedent" /></button>
            <button className="bouton-icone" onClick={() => p.onZapper(1)} title="Page ↓"><Icone nom="suivant" /></button>
          </>
        )}
        {p.aSuivant && <button className="bouton bouton-blanc petit" onClick={p.onSuivant} title="N">{t("lecteur.suivant")}</button>}
        <span className="espace" />
        <span className="decodeur" title="décodeur · images/s · Ko/image">
          {p.infos?.decodeur} · {p.bilan.ips} img/s · {p.bilan.ko.toFixed(0)} Ko
        </span>

        {/* Volume : icône = muet, curseur réactif, pourcentage visible */}
        <div className="groupe-volume">
          <button className="bouton-icone" onClick={p.volume.basculerMuet} title="M">
            <Icone nom={volumeAffiche === 0 ? "muet" : volumeAffiche < 0.5 ? "volume-bas" : "volume"} />
          </button>
          <input
            className="volume"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volumeAffiche}
            style={{ "--rempli": `${volumeAffiche * 100}%` } as React.CSSProperties}
            onChange={(e) => p.volume.regler(Number(e.currentTarget.value))}
          />
          <span className="volume-pourcent">{Math.round(volumeAffiche * 100)}</span>
        </div>

        <button className={`bouton-icone ${p.sousTitresActifs ? "allume" : ""}`} onClick={() => p.onMenu("sous-titres")} title="S"><Icone nom="sous-titres" /></button>
        <button className="bouton-icone" onClick={() => p.onMenu("audio")} title="⚙"><Icone nom="reglages" /></button>
        <div className={`groupe-minuteur ${p.minuteur.actif ? "allume" : ""}`} title={t("lecteur.minuteur")}>
          <Icone nom="minuteur" />
          <select className="minuteur-choix" value={choixMinuteur} onChange={(e) => changerMinuteur(e.currentTarget.value)} aria-label={t("lecteur.minuteur")} title={t("lecteur.minuteur")}>
            <option value="off">{t("lecteur.minuteurOff")}</option>
            {MINUTES_MINUTEUR.map((m) => <option key={m} value={m}>{m} min</option>)}
            <option value="fin">{t("lecteur.minuteurFinEpisode")}</option>
          </select>
          {p.minuteur.actif && <span className="minuteur-reste">{p.minuteur.libelle}</span>}
        </div>
        {p.aPanneau && <button className={`bouton-icone ${p.panneauOuvert ? "allume" : ""}`} onClick={p.onPanneau} title="P"><Icone nom="playlist" /></button>}
        <button className="bouton-icone" onClick={p.onAide} title="?"><Icone nom="aide" /></button>
        <button className="bouton-icone" onClick={p.onPleinEcran} title="F"><Icone nom="plein-ecran" /></button>
      </div>
    </div>
  );
}
