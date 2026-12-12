// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Fiche d'un film ou d'une série (mise en page de Stremio) :
//   à gauche : titre, infos (enrichies par TMDB), actions, casting, recos ;
//   à droite : épisodes (séries) puis sources (PanneauDroit).
// =====================================================================
import Icone from "../../components/Icone";
import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import BandeAnnonce, { Video as VideoBA } from "../../components/BandeAnnonce";
import BoutonListe from "../../components/BoutonListe";
import { t } from "../../lib/i18n";
import { basculerFavori, estFavori } from "../../lib/memoire";
import type { Flux, MetaApercu } from "../../lib/stremio";
import { Casting, OuRegarder, Recommandations } from "./BlocsTmdb";
import PanneauDroit from "./PanneauDroit";
import { ContexteLecture, Reco, codeEpisode } from "./types";
import { useFiche } from "./useFiche";

export type { ContexteLecture } from "./types";

type Props = {
  apercu: MetaApercu;
  /** `suivantes` : les autres sources à essayer si celle-ci est morte (plan B). */
  onLire: (flux: Flux, contexte: ContexteLecture, suivantes: Flux[]) => void;
  onOuvrirFiche: (m: MetaApercu) => void;
  onRetour: () => void;
};

export default function Fiche({ apercu, onLire, onOuvrirFiche, onRetour }: Props) {
  const f = useFiche(apercu);
  const { meta, tmdb, episode, estSerie, minutes } = f;
  const [favori, setFavori] = useState(estFavori(apercu.id));
  const [bandeAnnonce, setBandeAnnonce] = useState(false);
  const nom = tmdb?.titre || meta?.nom || apercu.nom;
  const fond = meta?.fond ?? tmdb?.fond ?? apercu.fond;

  const contexte = (): ContexteLecture => ({
    cle: estSerie && episode ? episode.id : apercu.id,
    titre: nom,
    sousTitre: estSerie && episode ? `${codeEpisode(episode)} · ${episode.titre}` : undefined,
    affiche: meta?.affiche ?? apercu.affiche,
    fond: (estSerie && episode?.miniature) || fond,
    meta: { id: apercu.id, type: apercu.type },
    episodes: estSerie ? meta?.videos : undefined,
    dureeMinutes: minutes,
  });

  /** Lance une source ; les sources lisibles suivantes servent de plan B (dans la qualité filtrée). */
  const lancer = (x: Flux) => {
    const lisibles = f.fluxFiltres.filter((y) => y.genre !== "externe");
    const i = lisibles.indexOf(x);
    onLire(x, contexte(), i >= 0 ? lisibles.slice(i + 1, i + 5) : []);
  };

  // Bandes-annonces : TMDB (dans ta langue) d'abord, sinon celles de Cinemeta.
  const videosBA: VideoBA[] = tmdb?.bandes_annonces.length
    ? tmdb.bandes_annonces.map((b) => ({ nom: b.nom, cle: b.cle }))
    : (meta?.bandes_annonces ?? []).map((cle, i) => ({ nom: `${t("fiche.bandeAnnonce").replace("🎞 ", "")} ${i + 1}`, cle }));

  const ouvrirReco = async (r: Reco) => {
    try {
      const imdb = await invoke<string>("tmdb_vers_imdb", { tmdbId: r.tmdb_id, sorte: r.sorte });
      onOuvrirFiche({ id: imdb, type: r.sorte, nom: r.titre, affiche: r.affiche, annee: r.annee, description: null, note: r.note?.toFixed(1) ?? null, fond: null, logo: null, genres: [] });
    } catch (e) {
      f.setErreur(String(e));
    }
  };

  return (
    <div className="page-fiche">
      <div className="fiche-fond" style={{ backgroundImage: fond ? `url(${fond})` : undefined }} />
      <div className="fiche-voile" />

      <div className="fiche-gauche">
        <button className="bouton bouton-blanc petit" onClick={onRetour}>{t("commun.retour")}</button>
        {meta?.logo && !tmdb ? <img className="fiche-logo" src={meta.logo} alt={nom} onError={(e) => (e.currentTarget.style.display = "none")} /> : null}
        <h1 className="fiche-titre">{nom}</h1>
        {tmdb?.slogan && <p className="fiche-slogan">« {tmdb.slogan} »</p>}
        <div className="pastilles gauche">
          {(meta?.annee ?? apercu.annee) && <span className="pastille">{meta?.annee ?? apercu.annee}</span>}
          {minutes && <span className="pastille">⏱ {minutes} min</span>}
          {meta?.note && <span className="pastille">IMDb ★ {meta.note}</span>}
          {tmdb?.note ? <span className="pastille">TMDB ★ {tmdb.note.toFixed(1)}</span> : null}
          {(tmdb?.genres.length ? tmdb.genres : meta?.genres ?? apercu.genres).slice(0, 4).map((g) => <span key={g} className="pastille">{g}</span>)}
        </div>
        <p className="fiche-resume">{tmdb?.resume ?? meta?.description ?? apercu.description ?? (f.erreur ? "" : t("commun.chargement"))}</p>
        {tmdb && tmdb.realisation.length > 0 && (
          <p className="fiche-realisation"><strong>{t("fiche.realisation")} :</strong> {tmdb.realisation.join(", ")}</p>
        )}
        <div className="fiche-actions">
          {!estSerie && (
            <button className="bouton bouton-orange" disabled={!f.premiere} onClick={() => f.premiere && lancer(f.premiere)}>
              <Icone nom="play" taille={18} /> {f.premiere
                ? t("fiche.lire")
                : f.fluxTries === null
                  ? t("fiche.recherche")
                  : f.fluxTries.length === 0 ? t("fiche.aucuneSource") : t("fiche.aucuneSourceFiltre")}
            </button>
          )}
          {!estSerie && <BoutonListe id={apercu.id} titre={nom} annee={meta?.annee ?? apercu.annee} affiche={meta?.affiche ?? apercu.affiche} />}
          {videosBA.length > 0 && <button className="bouton bouton-blanc" onClick={() => setBandeAnnonce(true)}><Icone nom="bande-annonce" taille={18} /> {t("fiche.bandeAnnonce")}</button>}
          <button className="bouton bouton-blanc" onClick={() => setFavori(basculerFavori(apercu))}>
            <Icone nom="coeur" taille={18} /> {favori ? t("fiche.dansFavoris") : t("fiche.favori")}
          </button>
        </div>
        {f.erreur && (
          <>
            <p className="erreur-texte">{f.erreur}</p>
            {/* En cas de bug : rappel pour vider le cache dans les réglages. */}
            <p className="aide rappel-cache">{t("bug.viderCache")}</p>
          </>
        )}
        {tmdb && <Casting tmdb={tmdb} />}
        {tmdb && <OuRegarder tmdb={tmdb} />}
        {tmdb && <Recommandations tmdb={tmdb} onOuvrir={ouvrirReco} />}
      </div>

      <PanneauDroit f={f} onLancer={lancer} />
      {bandeAnnonce && <BandeAnnonce titre={nom} videos={videosBA} onFermer={() => setBandeAnnonce(false)} />}
    </div>
  );
}
