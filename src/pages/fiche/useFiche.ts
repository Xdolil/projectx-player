// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  useFiche : les données d'une fiche (Cinemeta, TMDB, sources) et le
//  classement des sources (mortes à la fin ; connexion lente : fluides d'abord).
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { meilleureSource, minutesDe, modeLentActif, resolutionDe, seedersDe, verdict } from "../../lib/connexion";
import { langue } from "../../lib/i18n";
import { languesDisponibles, passeFiltreLangue } from "../../lib/langues";
import type { LangueFiltre } from "../../lib/langues";
import { passeFiltreQualite, qualitesDisponibles } from "../../lib/qualite";
import type { QualiteFiltre } from "../../lib/qualite";
import type { Flux, Meta, MetaApercu, Video } from "../../lib/stremio";
import type { FicheTmdb } from "./types";

export function useFiche(apercu: MetaApercu) {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [tmdb, setTmdb] = useState<FicheTmdb | null>(null);
  const [saison, setSaison] = useState<number | null>(null);
  const [episode, setEpisode] = useState<Video | null>(null);
  const [flux, setFlux] = useState<Flux[] | null>(null);
  const [erreur, setErreur] = useState("");
  // Filtre qualité des sources ("toutes", une hauteur, ou "inconnue").
  const [qualiteFiltre, setQualiteFiltre] = useState<QualiteFiltre>("toutes");
  // Filtre langue des sources ("toutes", un code langue, ou "inconnue").
  const [langueFiltre, setLangueFiltre] = useState<LangueFiltre>("toutes");
  const estSerie = apercu.type === "series";

  useEffect(() => {
    setMeta(null);
    setEpisode(null);
    setTmdb(null);
    invoke<Meta>("meta_stremio", { sorte: apercu.type, id: apercu.id })
      .then((m) => {
        setMeta(m);
        const saisons = [...new Set(m.videos.map((v) => v.saison ?? 0))].filter((s) => s > 0).sort((a, b) => a - b);
        setSaison(saisons[0] ?? null);
      })
      .catch((e) => setErreur(String(e)));
    // TMDB (clé officielle intégrée, ou la tienne) : textes traduits, casting, bandes-annonces…
    if (apercu.id.startsWith("tt")) {
      invoke<string>("tmdb_configure").then((source) => {
        if (source !== "aucune") invoke<FicheTmdb>("tmdb_fiche", { imdbId: apercu.id, sorte: apercu.type, langue: langue() }).then(setTmdb).catch(() => {});
      });
    }
  }, [apercu.id, apercu.type]);

  // Sources : pour un film tout de suite, pour une série quand un épisode est choisi.
  const idSources = estSerie ? episode?.id : apercu.id;
  useEffect(() => {
    if (!idSources) return;
    setFlux(null);
    // Nouveau film / nouvel épisode : on repart à « toutes les qualités » et « toutes les langues ».
    setQualiteFiltre("toutes");
    setLangueFiltre("toutes");
    invoke<Flux[]>("flux_stremio", { sorte: apercu.type, id: idSources, nom: meta?.nom ?? apercu.nom, annee: meta?.annee ?? apercu.annee })
      .then(setFlux)
      .catch((e) => setErreur(String(e)));
  }, [idSources, meta?.nom]);

  const minutes = tmdb?.duree ?? minutesDe(meta?.duree);
  const lent = modeLentActif();

  const fluxTries = useMemo(() => {
    if (!flux) return null;
    const rang = (f: Flux) => {
      if (f.genre === "externe") return 4;
      if (seedersDe(`${f.nom} ${f.titre}`) === 0) return 3;
      if (!lent) return 0;
      const v = verdict(f, minutes);
      return v.fluide ? 0 : v.debit === null ? 1 : 2;
    };
    return [...flux].sort((a, b) => {
      const d = rang(a) - rang(b);
      if (d !== 0 || !lent) return d;
      const va = verdict(a, minutes);
      const vb = verdict(b, minutes);
      return vb.fluide ? (resolutionDe(b.titre + b.nom) ?? 0) - (resolutionDe(a.titre + a.nom) ?? 0) : (va.debit ?? 99) - (vb.debit ?? 99);
    });
  }, [flux, lent, minutes]);

  const saisons = useMemo(() => [...new Set((meta?.videos ?? []).map((v) => v.saison ?? 0))].filter((s) => s > 0).sort((a, b) => a - b), [meta]);

  // Qualités et langues réellement disponibles + liste filtrée (les deux filtres se combinent).
  const qualites = useMemo(() => qualitesDisponibles(fluxTries ?? []), [fluxTries]);
  const langues = useMemo(() => languesDisponibles(fluxTries ?? []), [fluxTries]);
  // Si un filtre choisi n'existe plus (nouvelles sources), on retombe sur « toutes ».
  const filtreQualite: QualiteFiltre =
    qualiteFiltre === "toutes" || qualites.some((q) => q.cle === String(qualiteFiltre)) ? qualiteFiltre : "toutes";
  const filtreLangue: LangueFiltre =
    langueFiltre === "toutes" || langues.some((l) => l.cle === langueFiltre) ? langueFiltre : "toutes";
  const fluxFiltres = useMemo(
    () => (fluxTries ?? []).filter((x) => passeFiltreQualite(x, filtreQualite) && passeFiltreLangue(x, filtreLangue)),
    [fluxTries, filtreQualite, filtreLangue],
  );

  return {
    meta, tmdb, saison, setSaison, episode, setEpisode, erreur, setErreur, estSerie, minutes, lent, saisons,
    fluxTries,
    // Filtres qualité + langue
    qualitesDisponibles: qualites, qualiteFiltre: filtreQualite, setQualiteFiltre,
    languesDisponibles: langues, langueFiltre: filtreLangue, setLangueFiltre,
    fluxFiltres,
    episodes: (meta?.videos ?? []).filter((v) => (v.saison ?? 0) === saison),
    premiere: flux ? meilleureSource(fluxFiltres, minutes) : undefined,
  };
}

export type DonneesFiche = ReturnType<typeof useFiche>;
