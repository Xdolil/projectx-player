// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  FenetreDemarrage : la fenêtre qui montre ce qui se passe pendant qu'un
//  torrent démarre (recherche des pairs → préchargement → lecture).
// =====================================================================
import type { Progression } from "../lib/demarrage";
import { t } from "../lib/i18n";
import Mascotte from "./Mascotte";

type Props = { titre: string; progression: Progression | null; erreur: string | null; note?: string; onFermer: () => void };

export default function FenetreDemarrage({ titre, progression, erreur, note, onFermer }: Props) {
  let message = t("demarrage.connexion");
  let pourcentage: number | null = null;
  let details = "";
  if (progression?.etape === "metadonnees") {
    message = t("demarrage.pairs");
    details = `${progression.secondes} s · ${t("demarrage.listeFichiers")}`;
  } else if (progression?.etape === "prechargement") {
    message = t("demarrage.prechargement");
    pourcentage = progression.pourcentage;
    details = `${progression.pairs} ${t("fiche.seeders")} · ${progression.vitesse_mbps.toFixed(1)} Mo/s`;
  }

  return (
    <div className="voile">
      <div className="fenetre fenetre-demarrage">
        <Mascotte taille={110} className={erreur ? "" : "mascotte-rebond"} />
        <h3 className="fenetre-titre" title={titre}>{titre}</h3>
        {note && !erreur && <p className="note-secours">🔁 {note}</p>}
        {erreur ? (
          <>
            <p className="erreur-texte gros">{erreur}</p>
            {/* En cas de bug : rappel pour vider le cache dans les réglages. */}
            <p className="aide rappel-cache">{t("bug.viderCache")}</p>
            <button className="bouton bouton-orange" onClick={onFermer}>{t("commun.ok")}</button>
          </>
        ) : (
          <>
            <p className="fenetre-message">{message}</p>
            <div className="jauge grosse">
              <div className={pourcentage === null ? "indetermine" : ""} style={{ width: `${pourcentage ?? 35}%` }} />
            </div>
            <p className="fenetre-details">{details || " "}</p>
            <button className="bouton bouton-blanc petit" onClick={onFermer}>{t("commun.annuler")}</button>
          </>
        )}
      </div>
    </div>
  );
}
