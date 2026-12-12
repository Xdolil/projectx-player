// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Accueil (le "Board" de Stremio + la bannière de Streambert) :
//   - la bannière des films à la une
//   - "Continuer à regarder" (avec la progression)
//   - une rangée par catalogue d'addon
//   - les films gratuits d'Archive.org
// =====================================================================
import Icone from "../components/Icone";
import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import Banniere from "../components/Banniere";
import CarteAffiche from "../components/CarteAffiche";
import type { Film } from "../lib/archive";
import Rangee from "../components/Rangee";
import RangeeCatalogue from "./RangeeCatalogue";
import { t } from "../lib/i18n";
import { MonLien, lireLiens } from "../lib/liens";
import { EntreeHistorique, aContinuer, formaterTemps, retirerHistorique } from "../lib/memoire";
import { CatalogueInfo, MetaApercu } from "../lib/stremio";

type Props = {
  versionAddons: number;
  onOuvrirFiche: (m: MetaApercu) => void;
  onLireArchive: (f: Film) => void;
  onReprendre: (e: EntreeHistorique) => void;
  onVoirTout: (c: CatalogueInfo) => void;
  onLireLien: (l: MonLien) => void;
  onToutesMesLiens: () => void;
};

export default function Accueil({ versionAddons, onOuvrirFiche, onLireArchive, onReprendre, onVoirTout, onLireLien, onToutesMesLiens }: Props) {
  const mesLiens = lireLiens().slice(0, 20);
  const [catalogues, setCatalogues] = useState<CatalogueInfo[]>([]);
  // Tous les films/séries chargés par les rangées (pour le bouton "Surprends-moi").
  const tousLesMetas = useRef<MetaApercu[]>([]);
  const [, forcer] = useState(0);
  const ajouterMetas = (m: MetaApercu[]) => {
    tousLesMetas.current = [...tousLesMetas.current, ...m.filter((x) => !tousLesMetas.current.some((y) => y.id === x.id))];
    forcer((n) => n + 1);
  };
  const [aLaUne, setALaUne] = useState<MetaApercu[]>([]);
  const [continuer, setContinuer] = useState<EntreeHistorique[]>(aContinuer);
  const [gratuits, setGratuits] = useState<Film[]>([]);

  useEffect(() => {
    invoke<CatalogueInfo[]>("catalogues_stremio").then(setCatalogues).catch(() => setCatalogues([]));
  }, [versionAddons]);
  useEffect(() => {
    invoke<Film[]>("rechercher_films", { requete: "" }).then(setGratuits).catch(() => {});
  }, []);

  // Rangées : d'abord les catalogues "simples" (sans genre obligatoire), 6 au maximum.
  const rangees = catalogues.filter((c) => !c.genre_obligatoire).slice(0, 6);

  return (
    <div className="page-defilante">
      <div className="banniere-zone">
        <Banniere metas={aLaUne} onOuvrir={onOuvrirFiche} />
        {/* 🎲 Un film au hasard parmi les catalogues chargés */}
        {tousLesMetas.current.length > 0 && (
          <button
            className="bouton bouton-orange bouton-hasard"
            onClick={() => {
              const liste = tousLesMetas.current;
              onOuvrirFiche(liste[Math.floor(Math.random() * liste.length)]);
            }}
          >
            <Icone nom="hasard" taille={18} /> {t("accueil.hasard")}
          </button>
        )}
      </div>

      {continuer.length > 0 && (
        <Rangee titre={t("accueil.continuer")}>
          {continuer.map((e) => (
            <CarteAffiche
              key={e.cle}
              paysage
              titre={e.titre}
              image={e.fond ?? e.affiche}
              sousTitre={`${e.sousTitre ? e.sousTitre + " · " : ""}${t("accueil.reste")} ${formaterTemps(Math.max(0, e.duree - e.position))}`}
              progression={e.duree ? e.position / e.duree : undefined}
              onClic={() => onReprendre(e)}
              onRetirer={() => {
                retirerHistorique(e.cle);
                setContinuer(aContinuer());
              }}
            />
          ))}
        </Rangee>
      )}

      {mesLiens.length > 0 && (
        <Rangee titre={t("accueil.mesLiens")} sousTitre={t("accueil.mesLiensSous")} onVoirTout={onToutesMesLiens}>
          {mesLiens.map((l) => (
            <CarteAffiche key={l.id} paysage titre={l.titre} image={l.image} sousTitre={l.groupe} badge={t("commun.lien")} onClic={() => onLireLien(l)} />
          ))}
        </Rangee>
      )}

      {rangees.map((c, i) => (
        <RangeeCatalogue
          key={`${c.addon_id}/${c.type}/${c.id}`}
          catalogue={c}
          onOuvrirFiche={onOuvrirFiche}
          onVoirTout={() => onVoirTout(c)}
          onPremiers={(m) => {
            if (i === 0) setALaUne(m);
            ajouterMetas(m);
          }}
        />
      ))}

      {gratuits.length > 0 && (
        <Rangee titre={t("accueil.gratuits")} sousTitre={t("accueil.gratuitsSous")}>
          {gratuits.map((f) => (
            <CarteAffiche
              key={f.identifiant}
              paysage
              titre={f.titre}
              image={f.affiche}
              sousTitre={f.annee}
              badge={t("commun.gratuit")}
              onClic={() => onLireArchive(f)}
            />
          ))}
        </Rangee>
      )}

      {catalogues.length === 0 && (
        <p className="vide">{t("accueil.aucunCatalogue")}</p>
      )}
    </div>
  );
}
