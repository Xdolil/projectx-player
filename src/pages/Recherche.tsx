// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Recherche : les résultats de tous les addons + Archive.org.
// =====================================================================
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import CarteAffiche from "../components/CarteAffiche";
import { t } from "../lib/i18n";
import type { Film } from "../lib/archive";
import Rangee from "../components/Rangee";
import { progressionDe } from "../lib/memoire";
import { MetaApercu, NOM_TYPE, ResultatRecherche } from "../lib/stremio";

type Props = { texte: string; onOuvrirFiche: (m: MetaApercu) => void; onLireArchive: (f: Film) => void };

export default function Recherche({ texte, onOuvrirFiche, onLireArchive }: Props) {
  const [resultats, setResultats] = useState<ResultatRecherche[] | null>(null);
  const [films, setFilms] = useState<Film[] | null>(null);

  useEffect(() => {
    setResultats(null);
    setFilms(null);
    invoke<ResultatRecherche[]>("rechercher_stremio", { recherche: texte }).then(setResultats).catch(() => setResultats([]));
    invoke<Film[]>("rechercher_films", { requete: texte }).then(setFilms).catch(() => setFilms([]));
  }, [texte]);

  const rien = resultats?.length === 0 && films?.length === 0;

  return (
    <div className="page-defilante">
      <h1 className="titre-page page-padding">« {texte.toUpperCase()} »</h1>
      {(resultats === null || films === null) && <div className="chargement"><div className="spinner" />{t("recherche.enCours")}</div>}
      {rien && <p className="vide">{t("recherche.rien")}</p>}

      {resultats?.map((r) => (
        <Rangee
          key={`${r.catalogue.addon_id}/${r.catalogue.type}/${r.catalogue.id}`}
          titre={(NOM_TYPE[r.catalogue.type] ?? r.catalogue.type).toUpperCase()}
          sousTitre={r.catalogue.addon_nom}
        >
          {r.metas.map((m) => (
            <CarteAffiche key={m.id} titre={m.nom} image={m.affiche} sousTitre={m.annee} note={m.note} progression={progressionDe(m.id)} onClic={() => onOuvrirFiche(m)} />
          ))}
        </Rangee>
      ))}

      {films && films.length > 0 && (
        <Rangee titre={t("accueil.gratuits")} sousTitre={t("accueil.gratuitsSous")}>
          {films.map((f) => (
            <CarteAffiche key={f.identifiant} paysage titre={f.titre} image={f.affiche} sousTitre={f.annee} badge={t("commun.gratuit")} onClic={() => onLireArchive(f)} />
          ))}
        </Rangee>
      )}
    </div>
  );
}
