// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Bibliothèque : continuer à regarder, ma liste automatique, favoris, torrents
//  (le cache de streaming, et ceux qu'on a choisi de garder).
// =====================================================================
import { useState } from "react";
import Bibliotheque, { TorrentInfo } from "../components/Bibliotheque";
import CarteAffiche from "../components/CarteAffiche";
import type { Souhait } from "../lib/bibliotheque";
import ListeAuto from "./ListeAuto";
import { t } from "../lib/i18n";
import { EntreeHistorique, aContinuer, formaterTemps, lireFavoris, progressionDe, retirerHistorique } from "../lib/memoire";
import type { MetaApercu } from "../lib/stremio";

type Props = {
  onOuvrirFiche: (m: MetaApercu) => void;
  onReprendre: (e: EntreeHistorique) => void;
  onLireTorrent: (t: TorrentInfo) => void;
  onLireSouhait: (s: Souhait) => void;
};

export default function PageBibliotheque({ onOuvrirFiche, onReprendre, onLireTorrent, onLireSouhait }: Props) {
  const [continuer, setContinuer] = useState(aContinuer);
  const favoris = lireFavoris();

  return (
    <div className="page-defilante page-padding">
      <h1 className="titre-page">{t("biblio.titre")}</h1>

      <h2 className="sous-titre-page">{t("biblio.continuer")}</h2>
      {continuer.length === 0 ? (
        <p className="vide gauche">{t("biblio.rienEnCours")}</p>
      ) : (
        <div className="grille-paysage">
          {continuer.map((e) => (
            <CarteAffiche
              key={e.cle}
              paysage
              titre={e.titre}
              image={e.fond ?? e.affiche}
              sousTitre={`${e.sousTitre ? e.sousTitre + " · " : ""}${formaterTemps(e.position)} / ${formaterTemps(e.duree)}`}
              progression={e.duree ? e.position / e.duree : undefined}
              onClic={() => onReprendre(e)}
              onRetirer={() => {
                retirerHistorique(e.cle);
                setContinuer(aContinuer());
              }}
            />
          ))}
        </div>
      )}

      <ListeAuto onLire={onLireSouhait} onOuvrirFiche={onOuvrirFiche} />

      <h2 className="sous-titre-page">{t("biblio.favoris")}</h2>
      {favoris.length === 0 ? (
        <p className="vide gauche">{t("biblio.aucunFavori")}</p>
      ) : (
        <div className="grille-decouvrir">
          {favoris.map((m) => (
            <CarteAffiche key={m.id} titre={m.nom} image={m.affiche} sousTitre={m.annee} note={m.note} progression={progressionDe(m.id)} onClic={() => onOuvrirFiche(m)} />
          ))}
        </div>
      )}

      <h2 className="sous-titre-page">{t("biblio.torrents")}</h2>
      <p className="aide-page">
        {t("biblio.aide")}
      </p>
      <Bibliotheque onLire={onLireTorrent} />
    </div>
  );
}
