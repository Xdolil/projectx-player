// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  TestConnexion : mesure la connexion et dit clairement à l'utilisateur
//  ce qu'il peut regarder (SD, HD, Full HD, 4K). Proposé au premier
//  lancement, et à tout moment depuis les Réglages.
// =====================================================================
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { enregistrerVitesse } from "../lib/connexion";
import { t } from "../lib/i18n";
import { cle } from "../lib/stockage";
import Mascotte from "./Mascotte";

/** Débit nécessaire (Mo/s) pour regarder sans coupure, avec une marge. */
const PALIERS = [
  { cle: "connexion.sd", debit: 0.4 },
  { cle: "connexion.hd", debit: 0.8 },
  { cle: "connexion.fhd", debit: 1.6 },
  { cle: "connexion.uhd", debit: 4.0 },
] as const;

export function verdictConnexion(vitesse: number) {
  if (vitesse >= 4) return t("connexion.parfait");
  if (vitesse >= 1.6) return t("connexion.bien");
  if (vitesse >= 0.8) return t("connexion.moyen");
  return t("connexion.faible");
}

type Props = { onFermer: () => void };

export default function TestConnexion({ onFermer }: Props) {
  const [vitesse, setVitesse] = useState<number | null>(null);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    invoke<number>("tester_connexion")
      .then((v) => {
        enregistrerVitesse(v);
        setVitesse(v);
      })
      .catch(() => setErreur(true));
    localStorage.setItem(cle("test_fait"), "1");
  }, []);

  return (
    <div className="voile">
      <div className="fenetre fenetre-test">
        <Mascotte taille={100} className={vitesse === null && !erreur ? "mascotte-rebond" : ""} />
        <h3 className="fenetre-titre">{t("connexion.titre")}</h3>

        {vitesse === null && !erreur && (
          <>
            <p className="fenetre-message">{t("connexion.mesure")}</p>
            <div className="jauge grosse"><div className="indetermine" style={{ width: "35%" }} /></div>
          </>
        )}
        {erreur && <p className="erreur-texte gros">{t("connexion.erreur")}</p>}

        {vitesse !== null && (
          <>
            <div className="compteur-vitesse">
              <strong>{vitesse >= 10 ? vitesse.toFixed(0) : vitesse.toFixed(1)}</strong>
              <span>Mo/s · ≈ {(vitesse * 8).toFixed(0)} Mb/s</span>
            </div>
            <ul className="paliers">
              {PALIERS.map((p) => {
                const ok = vitesse >= p.debit;
                return (
                  <li key={p.cle} className={ok ? "ok" : "non"}>
                    <span>{ok ? "✓" : "✗"}</span>
                    {t(p.cle)}
                  </li>
                );
              })}
            </ul>
            <p className="verdict-connexion">{verdictConnexion(vitesse)}</p>
          </>
        )}

        <button className="bouton bouton-orange" onClick={onFermer} disabled={vitesse === null && !erreur}>
          {t("connexion.cestParti")}
        </button>
      </div>
    </div>
  );
}
