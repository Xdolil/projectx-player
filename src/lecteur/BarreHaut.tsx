// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  BarreHaut : retour, titre, et pastilles d'état (torrent, ffmpeg, direct).
// =====================================================================
import Icone, { NomIcone } from "../components/Icone";
import { t } from "../lib/i18n";
import type { InfosVideo, ModeSource, StatsTorrent } from "./types";

type Props = {
  titre: string;
  sousTitre?: string;
  mode: ModeSource;
  infos: InfosVideo | null;
  stats: StatsTorrent | null;
  onFermer: () => void;
};

const ETIQUETTE: Record<ModeSource, [NomIcone, string]> = { torrent: ["torrent", "TORRENT"], http: ["web", "WEB"], fichier: ["dossier", "FICHIER"] };

export default function BarreHaut({ titre, sousTitre, mode, infos, stats, onFermer }: Props) {
  return (
    <div className="lecteur-haut">
      <button className="bouton bouton-blanc petit" onClick={onFermer} title="Échap">{t("commun.retour")}</button>
      <span className="lecteur-titre">
        {titre}
        {sousTitre && <small> · {sousTitre}</small>}
      </span>
      {stats && !stats.termine && (
        <span className="pastille pastille-mode stats" title="Mo/s · pairs · %">
          <Icone nom="torrent" taille={13} /> {stats.vitesse_mbps.toFixed(1)} Mo/s · {stats.pairs} {t("fiche.seeders")} · {stats.progression.toFixed(0)} %
        </span>
      )}
      <span className={`pastille pastille-mode ${mode}`}><Icone nom={ETIQUETTE[mode][0]} taille={13} /> {ETIQUETTE[mode][1]}</span>
      {infos?.transcode && <span className="pastille pastille-mode transcode"><Icone nom="qualite" taille={13} /> FFMPEG</span>}
      {infos?.en_direct && <span className="pastille pastille-mode direct">🔴 {t("lecteur.direct")}</span>}
    </div>
  );
}
