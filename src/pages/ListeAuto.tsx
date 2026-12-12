// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  ListeAuto : la bibliothèque automatique dans « Ma bibliothèque ».
//  Chaque affiche montre où en est le robot ; un clic lit le film prêt
//  (ou relance la recherche d'un film introuvable).
// =====================================================================
import { useEffect, useState } from "react";
import CarteAffiche from "../components/CarteAffiche";
import { Souhait, limiteBiblio, listeSouhaits, reglerLimiteBiblio, relancerSouhait, retirerSouhait } from "../lib/bibliotheque";
import { t } from "../lib/i18n";
import type { MetaApercu } from "../lib/stremio";

const DEBITS = [0, 1, 2, 5, 10];

type Props = { onLire: (s: Souhait) => void; onOuvrirFiche: (m: MetaApercu) => void };

/** Le petit texte sous l'affiche. */
function etat(s: Souhait): string {
  if (s.statut === "telechargement") {
    const vitesse = s.vitesse_mbps > 0 ? ` · ${s.vitesse_mbps.toFixed(1)} Mo/s` : "";
    return s.message ?? `${t("liste.telechargement")} ${s.progression.toFixed(0)} %${vitesse}`;
  }
  if (s.statut === "introuvable") return `${t("liste.introuvable")}${s.message ? ` (${s.message})` : ""}`;
  return t(`liste.${s.statut}`);
}

export default function ListeAuto({ onLire, onOuvrirFiche }: Props) {
  const [liste, setListe] = useState<Souhait[] | null>(null);
  const [limite, setLimite] = useState(0);

  useEffect(() => {
    limiteBiblio().then(setLimite).catch(() => {});
    const charger = () => listeSouhaits().then(setListe).catch(() => setListe([]));
    charger();
    const minuteur = setInterval(charger, 3000); // le robot avance tout seul
    return () => clearInterval(minuteur);
  }, []);

  const clic = (s: Souhait) => {
    if (s.statut === "pret" && s.url) return onLire(s);
    if (s.statut === "introuvable") return void relancerSouhait(s.id);
    onOuvrirFiche({ id: s.id, type: "movie", nom: s.titre, affiche: s.affiche, annee: s.annee, description: null, note: null, fond: null, logo: null, genres: [] });
  };

  return (
    <>
      <div className="filtres">
        <h2 className="sous-titre-page">{t("liste.titre")}</h2>
        <span className="espace" />
        <label className="aide-page">
          {t("liste.debit")}{" "}
          <select className="selecteur" value={limite} onChange={(e) => { const v = Number(e.currentTarget.value); setLimite(v); reglerLimiteBiblio(v); }}>
            {DEBITS.map((d) => <option key={d} value={d}>{d === 0 ? t("liste.illimite") : `${d} Mo/s`}</option>)}
          </select>
        </label>
      </div>
      <p className="aide-page">{t("liste.aide")}</p>
      {liste && liste.length === 0 && <p className="vide gauche">{t("liste.vide")}</p>}
      <div className="grille-decouvrir">
        {liste?.map((s) => (
          <CarteAffiche
            key={s.id}
            titre={s.titre}
            image={s.affiche}
            sousTitre={etat(s)}
            badge={s.statut === "pret" ? "✅" : s.statut === "introuvable" ? "❌" : undefined}
            progression={s.statut === "telechargement" ? s.progression / 100 : undefined}
            onClic={() => clic(s)}
            onRetirer={() => confirm(t("liste.confirmer")) && retirerSouhait(s.id).then(() => setListe((l) => l?.filter((x) => x.id !== s.id) ?? null))}
          />
        ))}
      </div>
    </>
  );
}
