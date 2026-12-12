// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  MenuStyle : avance / retard des sous-titres et leur apparence.
// =====================================================================
import { t } from "../../lib/i18n";
import { COULEURS_FOND, COULEURS_TEXTE, POLICES, STYLE_PAR_DEFAUT, StyleSousTitres } from "../styleSousTitres";

type Props = {
  decalage: number;
  onDecaler: (d: number) => void;
  onDecalage: (v: number) => void;
  style: StyleSousTitres;
  onStyle: (s: StyleSousTitres) => void;
};

function Pastilles({ couleurs, valeur, onChoix }: { couleurs: string[]; valeur: string; onChoix: (c: string) => void }) {
  return (
    <span className="pastilles-couleurs">
      {couleurs.map((c) => (
        <button key={c} className={`pastille-couleur ${valeur === c ? "actif" : ""}`} style={{ background: c }} onClick={() => onChoix(c)} title={c} />
      ))}
      <input type="color" value={valeur} onChange={(e) => onChoix(e.currentTarget.value)} title="…" />
    </span>
  );
}

export default function MenuStyle({ decalage, onDecaler, onDecalage, style, onStyle }: Props) {
  const changer = (m: Partial<StyleSousTitres>) => onStyle({ ...style, ...m });

  return (
    <div className="menu-reglages-st">
      {/* Avance / retard */}
      <p className="menu-groupe">⏱ {t("st.synchro")}</p>
      <div className="synchro">
        <button className="onglet petit" onClick={() => onDecaler(-1)}>−1 s</button>
        <button className="onglet petit" onClick={() => onDecaler(-0.1)}>−0,1</button>
        <input
          className="champ synchro-valeur"
          type="number"
          step={0.1}
          value={decalage}
          onChange={(e) => onDecalage(Number(e.currentTarget.value) || 0)}
        />
        <button className="onglet petit" onClick={() => onDecaler(0.1)}>+0,1</button>
        <button className="onglet petit" onClick={() => onDecaler(1)}>+1 s</button>
        <button className="onglet petit" onClick={() => onDecalage(0)}>0</button>
      </div>
      <p className="menu-info">{t("st.synchroAide")}</p>

      {/* Apparence */}
      <p className="menu-groupe">🎨 {t("st.apparence")}</p>
      <label>
        {t("st.taille")} <strong>{Math.round(style.taille * 100)} %</strong>
        <input type="range" min={0.6} max={2.5} step={0.05} value={style.taille} onChange={(e) => changer({ taille: Number(e.currentTarget.value) })} />
      </label>
      <label>
        {t("st.position")} <strong>{style.position} %</strong>
        <input type="range" min={2} max={45} step={1} value={style.position} onChange={(e) => changer({ position: Number(e.currentTarget.value) })} />
      </label>
      <label>
        {t("st.couleur")} <Pastilles couleurs={COULEURS_TEXTE} valeur={style.couleur} onChoix={(couleur) => changer({ couleur })} />
      </label>
      <label>
        {t("st.fond")} <Pastilles couleurs={COULEURS_FOND} valeur={style.fond} onChoix={(fond) => changer({ fond })} />
      </label>
      <label>
        {t("st.opacite")} <strong>{Math.round(style.opaciteFond * 100)} %</strong>
        <input type="range" min={0} max={1} step={0.05} value={style.opaciteFond} onChange={(e) => changer({ opaciteFond: Number(e.currentTarget.value) })} />
      </label>
      <label>
        {t("st.police")}
        <select className="selecteur" value={style.police} onChange={(e) => changer({ police: e.currentTarget.value as StyleSousTitres["police"] })}>
          {Object.keys(POLICES).map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
      <div className="choix">
        <button className={`onglet petit ${style.contour ? "actif" : ""}`} onClick={() => changer({ contour: !style.contour })}>{t("st.contour")}</button>
        <button className={`onglet petit ${style.gras ? "actif" : ""}`} onClick={() => changer({ gras: !style.gras })}>{t("st.gras")}</button>
        <button className="onglet petit" onClick={() => onStyle(STYLE_PAR_DEFAUT)}>↺ {t("st.defaut")}</button>
      </div>
      <p className="apercu-st" style={{ fontFamily: POLICES[style.police], color: style.couleur, fontWeight: style.gras ? 700 : 400 }}>
        <span style={{ background: `${style.fond}${Math.round(style.opaciteFond * 255).toString(16).padStart(2, "0")}` }}>{t("st.apercu")}</span>
      </p>
    </div>
  );
}
