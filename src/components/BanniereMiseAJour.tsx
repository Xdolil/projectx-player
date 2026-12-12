// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  BanniereMiseAJour : petite carte en bas à droite quand une release
//  plus récente existe sur GitHub. Le bouton ouvre la page de la release.
// =====================================================================
import { openUrl } from "@tauri-apps/plugin-opener";
import { t } from "../lib/i18n";
import type { MiseAJour } from "../lib/miseAJour";
import Icone from "./Icone";

type Props = { maj: MiseAJour; onFermer: () => void };

export default function BanniereMiseAJour({ maj, onFermer }: Props) {
  return (
    <aside className="banniere-maj" role="status" aria-live="polite">
      <span className="banniere-maj-icone"><Icone nom="importer" taille={24} /></span>
      <div>
        <b>{t("maj.titre")}</b>
        <p>{t("maj.texte").replace("{version}", maj.version)}</p>
        <div className="banniere-maj-actions">
          <button className="bouton bouton-orange petit" onClick={() => openUrl(maj.url)}>
            {t("maj.telecharger")}
          </button>
          <button className="bouton bouton-blanc petit" onClick={onFermer}>
            {t("maj.plusTard")}
          </button>
        </div>
      </div>
    </aside>
  );
}
