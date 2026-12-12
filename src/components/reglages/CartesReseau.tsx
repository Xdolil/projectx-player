// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Cartes "réseau" : cache modéré (comme Stremio) et connexion.
// =====================================================================
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { choisirModeLent, modeLent, vitesseConnexion } from "../../lib/connexion";
import { t } from "../../lib/i18n";
import { formaterTaille } from "../../lib/memoire";
import { limiteCacheGo, tamponDemarrageMo } from "../../lib/reglages";
import { verdictConnexion } from "../TestConnexion";
import Choix from "./Choix";

export function CarteCache() {
  const [limite, setLimite] = useState(limiteCacheGo);
  const [cache, setCache] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => {
    invoke<number>("taille_cache").then(setCache);
  }, []);

  const vider = async () => {
    const libere = await invoke<number>("nettoyer_cache", { saufUrl: null, limiteOctets: null });
    setMessage(`✔ ${formaterTaille(libere)}`);
    setCache(await invoke<number>("taille_cache"));
  };

  return (
    <article className="carte-reglage">
      <h3>💾 CACHE MODÉRÉ (COMME STREMIO)</h3>
      <p>
        Le film est téléchargé dans un cache pendant que tu le regardes. Au-delà de la limite, les films regardés il y a le
        plus longtemps sont supprimés. Lecteur fermé = torrent en pause. Les torrents épinglés 📌 ne sont jamais supprimés.
      </p>
      <p className="sous-titre-reglage">Taille maximale du cache</p>
      <Choix
        valeur={limite}
        options={[[0, "AUCUN (TOUT SUPPRIMER)"], [2, "2 GO"], [5, "5 GO"], [10, "10 GO"]]}
        onChoix={(v) => {
          setLimite(v);
          localStorage.setItem("cache_limite_go", String(v));
        }}
      />
      <p>Cache actuel : <strong>{cache === null ? "…" : formaterTaille(cache)}</strong></p>
      <div className="choix">
        <button className="bouton bouton-orange petit" onClick={vider}>{t("reglages.viderCache")}</button>
        {message && <span className="ok-texte">{message}</span>}
      </div>
    </article>
  );
}

export function CarteConnexion({ onTester }: { onTester: () => void }) {
  const [lent, setLent] = useState(modeLent);
  const [tampon, setTampon] = useState(tamponDemarrageMo);
  const [vitesse, setVitesse] = useState(vitesseConnexion);
  // La vitesse est mise à jour quand la fenêtre de test se ferme.
  useEffect(() => {
    const minuteur = setInterval(() => setVitesse(vitesseConnexion()), 1500);
    return () => clearInterval(minuteur);
  }, []);

  return (
    <article className="carte-reglage">
      <h3>{t("reglages.connexion")}</h3>
      <div className="choix">
        <button className="bouton bouton-orange petit" onClick={onTester}>{t("reglages.tester")}</button>
        <strong>{vitesse ? `${vitesse.toFixed(1)} Mo/s (≈ ${(vitesse * 8).toFixed(0)} Mb/s)` : t("reglages.pasMesuree")}</strong>
      </div>
      {vitesse && <p className="ok-texte">{verdictConnexion(vitesse)}</p>}
      <p className="sous-titre-reglage">{t("reglages.modeLent")}</p>
      <Choix
        valeur={lent}
        options={[["non", t("reglages.illimite")], ["auto", `${t("reglages.auto")} (< 2,5 MO/S)`], ["oui", t("reglages.toujours")]]}
        onChoix={(v) => {
          setLent(v);
          choisirModeLent(v);
        }}
      />
      <p className="sous-titre-reglage">Tampon au démarrage (torrents)</p>
      <Choix
        valeur={tampon}
        options={[[6, "⚡ 6 MO"], [12, "⚖ 12 MO"], [48, "🐢 48 MO"]]}
        onChoix={(v) => {
          setTampon(v);
          localStorage.setItem("tampon_mo", String(v));
          invoke("regler_prechargement", { megaOctets: v });
        }}
      />
      <p className="aide">Plus de tampon = démarrage un peu plus long, mais moins de coupures ensuite.</p>
    </article>
  );
}
