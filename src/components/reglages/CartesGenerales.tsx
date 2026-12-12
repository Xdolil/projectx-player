// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Cartes "générales" : langue + apparence, et la clé TMDB.
// =====================================================================
import Icone from "../Icone";
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { LANGUES, changerLangue, t, useLangue } from "../../lib/i18n";
import { changerTheme, useTheme } from "../../lib/theme";

export function CarteLangueTheme() {
  const langue = useLangue();
  const theme = useTheme();
  return (
    <article className="carte-reglage">
      <h3>{t("reglages.langue")}</h3>
      <div className="choix">
        {LANGUES.map((l) => (
          <button key={l.code} className={`onglet ${langue === l.code ? "actif" : ""}`} onClick={() => changerLangue(l.code)}>
            {l.drapeau} {l.nom}
          </button>
        ))}
      </div>
      <h3>{t("reglages.apparence")}</h3>
      <div className="choix">
        <button className={`onglet ${theme === "clair" ? "actif" : ""}`} onClick={() => changerTheme("clair")}><Icone nom="soleil" taille={16} /> {t("theme.clair")}</button>
        <button className={`onglet ${theme === "sombre" ? "actif" : ""}`} onClick={() => changerTheme("sombre")}><Icone nom="lune" taille={16} /> {t("theme.sombre")}</button>
      </div>
    </article>
  );
}

export function CarteTmdb() {
  const [cle, setCle] = useState("");
  // Quelle clé sert : la clé officielle intégrée, la tienne, ou aucune.
  const [source, setSource] = useState<"officielle" | "perso" | "aucune" | null>(null);
  const [message, setMessage] = useState("");
  const actualiser = () => invoke<"officielle" | "perso" | "aucune">("tmdb_configure").then(setSource);
  useEffect(() => {
    actualiser();
  }, []);

  const enregistrer = async (valeur: string) => {
    setMessage("…");
    try {
      await invoke("regler_cle_tmdb", { cle: valeur });
      setCle("");
      setMessage("");
      actualiser();
    } catch (e) {
      setMessage("❌ " + String(e));
    }
  };

  const etat = source === "officielle" ? t("reglages.tmdbOfficielle") : source === "perso" ? t("reglages.tmdbPerso") : t("reglages.tmdbNon");
  return (
    <article className="carte-reglage">
      <h3>{t("reglages.tmdb")}</h3>
      <p>{t("reglages.tmdbTexte")}</p>
      <p className={source && source !== "aucune" ? "ok-texte" : "aide"}>{source === null ? "…" : etat}</p>
      <details>
        <summary className="aide">{t("reglages.tmdbAide")}</summary>
        <input className="champ" type="password" value={cle} onChange={(e) => setCle(e.currentTarget.value)} placeholder="Clé API v3 / jeton v4 (eyJ…)" />
        <div className="choix">
          <button className="bouton bouton-orange petit" disabled={!cle.trim()} onClick={() => enregistrer(cle)}>{t("reglages.enregistrer")}</button>
          {source === "perso" && <button className="bouton bouton-blanc petit" onClick={() => enregistrer("")}>{t("reglages.tmdbRetour")}</button>}
          <button className="bouton bouton-blanc petit" onClick={() => openUrl("https://www.themoviedb.org/settings/api")}>↗ themoviedb.org</button>
          {message && <span className="erreur-texte">{message}</span>}
        </div>
      </details>
      <p className="aide">{t("reglages.tmdbMention")}</p>
    </article>
  );
}
