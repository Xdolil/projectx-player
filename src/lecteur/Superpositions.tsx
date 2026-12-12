// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Superpositions : ce qui s'affiche par-dessus la vidéo
//   sous-titres · carte "épisode suivant" · "passer l'intro" · aide.
// =====================================================================
import { t } from "../lib/i18n";
import { StyleSousTitres, styleBloc, styleLigne } from "./styleSousTitres";

export function SousTitres({ lignes, style, controlesVisibles }: { lignes: string[]; style: StyleSousTitres; controlesVisibles: boolean }) {
  if (!lignes.length) return null;
  return (
    <div className="sous-titres" style={styleBloc(style, controlesVisibles)}>
      {lignes.map((l, i) => <span key={i} style={styleLigne(style)}>{l}</span>)}
    </div>
  );
}

type PropsSuivant = { titre: string; reste: number; seuil: number; onLancer: () => void; onAnnuler: () => void };

export function CarteSuivant({ titre, reste, seuil, onLancer, onAnnuler }: PropsSuivant) {
  return (
    <div className="carte-suivant" onClick={(e) => e.stopPropagation()}>
      <span className="carte-suivant-titre">{t("lecteur.episodeSuivant")}</span>
      <strong>{titre}</strong>
      <div className="jauge"><div style={{ width: `${((seuil - reste) / seuil) * 100}%` }} /></div>
      <div className="choix">
        <button className="bouton bouton-orange petit" onClick={onLancer}>{t("lecteur.maintenant")}</button>
        <button className="bouton bouton-blanc petit" onClick={onAnnuler}>{t("commun.annuler")}</button>
      </div>
    </div>
  );
}

export function Reperes({ onIntro, onGenerique }: { onIntro: () => void; onGenerique: () => void }) {
  return (
    <div className="reperes" onClick={(e) => e.stopPropagation()}>
      <button className="onglet petit" onClick={onIntro} title={t("lecteur.marquerIntroAide")}>🎯 {t("lecteur.marquerIntro")}</button>
      <button className="onglet petit" onClick={onGenerique} title={t("lecteur.marquerGeneriqueAide")}>🎯 {t("lecteur.marquerGenerique")}</button>
    </div>
  );
}

const RACCOURCIS: [string, string][] = [
  ["Espace / K", "⏯"],
  ["← →", "−10 s / +10 s (Maj : 1 min)"],
  ["J / L", "−30 s / +30 s"],
  ["↑ ↓ / 🖱", "Volume"],
  ["M", "Muet"],
  ["S", "Sous-titres ON / OFF"],
  ["G / H", "Sous-titres −0,1 s / +0,1 s"],
  ["N", "Épisode suivant"],
  ["I", "Passer l'intro"],
  ["P", "Épisodes / playlist"],
  ["Page ↑ ↓", "Chaîne − / +"],
  ["F", "Plein écran"],
  ["Échap", "Retour"],
];

export function Aide({ onFermer }: { onFermer: () => void }) {
  return (
    <div className="aide-raccourcis" onClick={onFermer}>
      <div className="fenetre aide-fenetre" onClick={(e) => e.stopPropagation()}>
        <h3>{t("lecteur.raccourcis")}</h3>
        <dl>
          {RACCOURCIS.map(([touche, action]) => (
            <div key={touche} className="raccourci">
              <dt>{touche}</dt>
              <dd>{action}</dd>
            </div>
          ))}
        </dl>
        <button className="bouton bouton-orange petit" onClick={onFermer}>OK !</button>
      </div>
    </div>
  );
}
