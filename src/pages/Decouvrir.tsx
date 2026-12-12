// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Découvrir (comme Stremio) : on choisit le type, le catalogue et le
//  genre, et on parcourt toute la grille d'affiches.
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import CarteAffiche from "../components/CarteAffiche";
import { t, t as tr } from "../lib/i18n";
import { progressionDe } from "../lib/memoire";
import { CatalogueInfo, MetaApercu, NOM_TYPE } from "../lib/stremio";

type Props = {
  versionAddons: number;
  initial?: CatalogueInfo | null;
  onOuvrirFiche: (m: MetaApercu) => void;
};

const cleDe = (c: CatalogueInfo) => `${c.addon_id}|${c.type}|${c.id}`;

export default function Decouvrir({ versionAddons, initial, onOuvrirFiche }: Props) {
  const [catalogues, setCatalogues] = useState<CatalogueInfo[]>([]);
  const [type, setType] = useState(initial?.type ?? "movie");
  const [cle, setCle] = useState(initial ? cleDe(initial) : "");
  const [genre, setGenre] = useState("");
  const [metas, setMetas] = useState<MetaApercu[]>([]);
  const [chargement, setChargement] = useState(false);
  const [fin, setFin] = useState(false);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    invoke<CatalogueInfo[]>("catalogues_stremio").then(setCatalogues);
  }, [versionAddons]);

  const types = useMemo(() => [...new Set(catalogues.map((c) => c.type))], [catalogues]);
  const duType = catalogues.filter((c) => c.type === type);
  const catalogue = duType.find((c) => cleDe(c) === cle) ?? duType[0];

  // Si le catalogue exige un genre, on prend le premier.
  useEffect(() => {
    if (catalogue?.genre_obligatoire && !genre) setGenre(catalogue.genres[0] ?? "");
  }, [catalogue, genre]);

  async function charger(depuis: number) {
    if (!catalogue) return;
    setChargement(true);
    setErreur("");
    try {
      const page = await invoke<MetaApercu[]>("catalogue_stremio", {
        addonId: catalogue.addon_id,
        sorte: catalogue.type,
        id: catalogue.id,
        sauter: depuis,
        genre: genre || null,
      });
      setFin(page.length === 0);
      setMetas((avant) => (depuis === 0 ? page : [...avant, ...page.filter((m) => !avant.some((a) => a.id === m.id))]));
    } catch (e) {
      setErreur(String(e));
    }
    setChargement(false);
  }
  useEffect(() => {
    setMetas([]);
    charger(0);
  }, [catalogue && cleDe(catalogue), genre]);

  return (
    <div className="page-defilante page-padding">
      <h1 className="titre-page">{t("decouvrir.titre")}</h1>

      <div className="filtres">
        <div className="choix">
          {types.map((t) => (
            <button key={t} className={`onglet ${t === type ? "actif" : ""}`} onClick={() => { setType(t); setCle(""); setGenre(""); }}>
              {(t === "movie" ? tr("commun.films") : t === "series" ? tr("commun.series") : NOM_TYPE[t] ?? t).toUpperCase()}
            </button>
          ))}
        </div>
        <select className="selecteur" value={catalogue ? cleDe(catalogue) : ""} onChange={(e) => { setCle(e.currentTarget.value); setGenre(""); }}>
          {duType.map((c) => (
            <option key={cleDe(c)} value={cleDe(c)}>{c.nom} · {c.addon_nom}</option>
          ))}
        </select>
        {catalogue && catalogue.genres.length > 0 && (
          <select className="selecteur" value={genre} onChange={(e) => setGenre(e.currentTarget.value)}>
            {!catalogue.genre_obligatoire && <option value="">{t("decouvrir.tousGenres")}</option>}
            {catalogue.genres.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        )}
      </div>

      {erreur && <p className="erreur-texte">{erreur}</p>}
      <div className="grille-decouvrir">
        {metas.map((m) => (
          <CarteAffiche
            key={m.id}
            titre={m.nom}
            image={m.affiche}
            sousTitre={m.annee}
            note={m.note}
            progression={progressionDe(m.id)}
            onClic={() => onOuvrirFiche(m)}
          />
        ))}
      </div>
      {chargement ? (
        <div className="chargement"><div className="spinner" /></div>
      ) : (
        metas.length > 0 && !fin && (
          <div className="centre">
            <button className="bouton bouton-blanc" onClick={() => charger(metas.length)}>{t("commun.voirPlus")}</button>
          </div>
        )
      )}
      {!chargement && metas.length === 0 && !erreur && <p className="vide">{t("decouvrir.rien")}</p>}
    </div>
  );
}
