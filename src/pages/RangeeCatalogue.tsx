// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  RangeeCatalogue : une rangée de l'accueil qui charge elle-même son
//  catalogue (avec des cartes "fantômes" pendant le chargement).
// =====================================================================
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import CarteAffiche from "../components/CarteAffiche";
import Rangee from "../components/Rangee";
import { progressionDe } from "../lib/memoire";
import { CatalogueInfo, MetaApercu, NOM_TYPE } from "../lib/stremio";

/** Une rangée qui charge elle-même son catalogue. */
export default function RangeeCatalogue({ catalogue, onOuvrirFiche, onVoirTout, onPremiers }: {
  catalogue: CatalogueInfo;
  onOuvrirFiche: (m: MetaApercu) => void;
  onVoirTout: () => void;
  onPremiers?: (m: MetaApercu[]) => void;
}) {
  const [metas, setMetas] = useState<MetaApercu[] | null>(null);
  useEffect(() => {
    invoke<MetaApercu[]>("catalogue_stremio", {
      addonId: catalogue.addon_id,
      sorte: catalogue.type,
      id: catalogue.id,
      genre: catalogue.genre_obligatoire ? catalogue.genres[0] : null,
    })
      .then((m) => {
        setMetas(m);
        onPremiers?.(m);
      })
      .catch(() => setMetas([]));
  }, [catalogue.addon_id, catalogue.type, catalogue.id]);

  if (metas && metas.length === 0) return null;
  return (
    <Rangee titre={`${catalogue.nom} · ${NOM_TYPE[catalogue.type] ?? catalogue.type}`} sousTitre={catalogue.addon_nom} onVoirTout={onVoirTout}>
      {metas === null
        ? Array.from({ length: 8 }, (_, i) => <div key={i} className="carte-affiche fantome" />)
        : metas.slice(0, 20).map((m) => (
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
    </Rangee>
  );
}
