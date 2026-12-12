// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  MenuLecteur : le panneau ⚙ du lecteur, avec 4 onglets :
//   SOUS-TITRES · STYLE (synchro + apparence) · AUDIO · QUALITÉ
// =====================================================================
import Icone, { NomIcone } from "../../components/Icone";
import { t } from "../../lib/i18n";
import type { StyleSousTitres } from "../styleSousTitres";
import { MenuAudio, MenuQualite } from "./MenuAudioQualite";
import MenuStyle from "./MenuStyle";
import MenuSousTitres from "./MenuSousTitres";
import type { ChoixSousTitre, MenuPistes, Onglet, SousTitreDistant } from "./types";

type Props = {
  onglet: Onglet;
  setOnglet: (o: Onglet) => void;
  menu: MenuPistes | null;
  /** Un changement de piste / qualité est en cours (on évite les doubles clics). */
  occupe: boolean;
  distants: SousTitreDistant[] | null;
  choix: ChoixSousTitre;
  onChoisir: (c: ChoixSousTitre) => void;
  decalage: number;
  onDecaler: (d: number) => void;
  onDecalage: (v: number) => void;
  style: StyleSousTitres;
  onStyle: (s: StyleSousTitres) => void;
  onAudio: (i: number) => void;
  onLangueHls: (i: number) => void;
  onQualite: (h: number | null) => void;
  onVariante: (i: number | null) => void;
  onFermer: () => void;
};

const ONGLETS: [Onglet, NomIcone][] = [
  ["sous-titres", "sous-titres"],
  ["style", "palette"],
  ["audio", "volume"],
  ["qualite", "qualite"],
];

export default function MenuLecteur(p: Props) {
  return (
    <div className="menu-lecteur" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
      <div className="menu-onglets">
        {ONGLETS.map(([o, icone]) => (
          <button key={o} className={`onglet ${p.onglet === o ? "actif" : ""}`} onClick={() => p.setOnglet(o)}>
            <Icone nom={icone} taille={16} /> {t(`menu.${o}` as "menu.audio")}
          </button>
        ))}
        <span className="espace" />
        <button className="bouton-icone mini" onClick={p.onFermer}><Icone nom="fermer" taille={14} /></button>
      </div>
      {p.occupe && <p className="menu-occupe"><span className="spinner petit" /> {t("menu.changement")}</p>}
      <div className="menu-contenu">
        {p.onglet === "sous-titres" && <MenuSousTitres menu={p.menu} distants={p.distants} choix={p.choix} onChoisir={p.onChoisir} />}
        {p.onglet === "style" && <MenuStyle decalage={p.decalage} onDecaler={p.onDecaler} onDecalage={p.onDecalage} style={p.style} onStyle={p.onStyle} />}
        {p.onglet === "audio" && <MenuAudio menu={p.menu} occupe={p.occupe} onAudio={p.onAudio} onLangueHls={p.onLangueHls} />}
        {p.onglet === "qualite" && <MenuQualite menu={p.menu} occupe={p.occupe} onQualite={p.onQualite} onVariante={p.onVariante} />}
      </div>
    </div>
  );
}
