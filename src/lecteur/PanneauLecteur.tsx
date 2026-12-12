// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  PanneauLecteur : le panneau qui glisse à droite du lecteur
//   - série : la liste des épisodes (par saison), l'épisode en cours en
//     surbrillance → un clic lance un autre épisode ;
//   - liens / IPTV : la playlist (recherche, catégories) → un clic change
//     de chaîne, sans quitter le lecteur.
// =====================================================================
import Icone from "../components/Icone";
import { useEffect, useMemo, useRef, useState } from "react";
import { t } from "../lib/i18n";
import type { MonLien } from "../lib/liens";
import { lireHistorique } from "../lib/memoire";
import type { Video } from "../lib/stremio";
import type { DonneesPanneau } from "./types";

type Props =
  | { mode: "episodes"; episodes: Video[]; courant: string; onEpisode: (v: Video) => void; onFermer: () => void }
  | { mode: "playlist"; liens: MonLien[]; courant: string; onLien: (l: MonLien) => void; onFermer: () => void };

/** Raccourci : le panneau à partir des données du lecteur (épisodes ou playlist). */
export function Panneau({ donnees, onFermer }: { donnees: DonneesPanneau; onFermer: () => void }) {
  return donnees.mode === "episodes" ? <PanneauLecteur {...donnees} onFermer={onFermer} /> : <PanneauLecteur {...donnees} onFermer={onFermer} />;
}

const MAX_AFFICHES = 400;

export default function PanneauLecteur(props: Props) {
  const liste = useRef<HTMLDivElement>(null);

  // Faire défiler jusqu'à l'élément en cours à l'ouverture.
  useEffect(() => {
    liste.current?.querySelector(".actif")?.scrollIntoView({ block: "center" });
  }, []);

  return (
    <aside className="panneau-lecteur" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      <div className="panneau-lecteur-entete">
        <strong><Icone nom={props.mode === "episodes" ? "tele" : "iptv"} taille={18} /> {props.mode === "episodes" ? t("lecteur.episodes") : t("lecteur.playlist")}</strong>
        <span className="espace" />
        <button className="bouton-icone mini" onClick={props.onFermer}><Icone nom="fermer" taille={14} /></button>
      </div>
      {props.mode === "episodes" ? <Episodes {...props} conteneur={liste} /> : <Playlist {...props} conteneur={liste} />}
    </aside>
  );
}

function Episodes({ episodes, courant, onEpisode, conteneur }: Extract<Props, { mode: "episodes" }> & { conteneur: React.RefObject<HTMLDivElement | null> }) {
  const saisons = useMemo(() => [...new Set(episodes.map((e) => e.saison ?? 0))].sort((a, b) => a - b), [episodes]);
  const saisonCourante = episodes.find((e) => e.id === courant)?.saison ?? saisons[0] ?? 0;
  const [saison, setSaison] = useState(saisonCourante);
  const vus = useMemo(() => new Set(lireHistorique().map((e) => e.cle)), []);

  return (
    <>
      {saisons.length > 1 && (
        <div className="panneau-lecteur-saisons">
          {saisons.map((s) => (
            <button key={s} className={`onglet petit ${s === saison ? "actif" : ""}`} onClick={() => setSaison(s)}>
              {s === 0 ? "★" : `S${s}`}
            </button>
          ))}
        </div>
      )}
      <div className="panneau-lecteur-liste" ref={conteneur}>
        {episodes
          .filter((e) => (e.saison ?? 0) === saison)
          .map((e) => (
            <button key={e.id} className={`panneau-ligne ${e.id === courant ? "actif" : ""} ${vus.has(e.id) ? "vu" : ""}`} onClick={() => e.id !== courant && onEpisode(e)}>
              {e.miniature ? <img src={e.miniature} alt="" loading="lazy" /> : <span className="panneau-vignette">{e.episode}</span>}
              <span className="panneau-texte">
                <strong>{e.episode}. {e.titre || `Episode ${e.episode}`}</strong>
                {e.id === courant ? <small>▶ {t("lecteur.enCours")}</small> : vus.has(e.id) ? <small>✓ {t("fiche.vu")}</small> : null}
              </span>
            </button>
          ))}
      </div>
    </>
  );
}

function Playlist({ liens, courant, onLien, conteneur }: Extract<Props, { mode: "playlist" }> & { conteneur: React.RefObject<HTMLDivElement | null> }) {
  const [filtre, setFiltre] = useState("");
  const [groupe, setGroupe] = useState<string | null>(null);
  const groupes = useMemo(() => [...new Set(liens.map((l) => l.groupe).filter(Boolean))] as string[], [liens]);
  const visibles = liens.filter((l) => (!groupe || l.groupe === groupe) && (!filtre || l.titre.toLowerCase().includes(filtre.toLowerCase())));

  return (
    <>
      <input className="champ" value={filtre} onChange={(e) => setFiltre(e.currentTarget.value)} placeholder="🔍" autoFocus={false} />
      {groupes.length > 1 && (
        <select className="selecteur" value={groupe ?? ""} onChange={(e) => setGroupe(e.currentTarget.value || null)}>
          <option value="">{t("lecteur.toutesCategories")} ({liens.length})</option>
          {groupes.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      )}
      <div className="panneau-lecteur-liste" ref={conteneur}>
        {visibles.slice(0, MAX_AFFICHES).map((l, i) => (
          <button key={l.id} className={`panneau-ligne compacte ${l.url === courant ? "actif" : ""}`} onClick={() => l.url !== courant && onLien(l)}>
            {l.image ? <img src={l.image} alt="" loading="lazy" /> : <span className="panneau-vignette">{i + 1}</span>}
            <span className="panneau-texte">
              <strong>{l.titre}</strong>
              {l.groupe && <small>{l.groupe}</small>}
            </span>
          </button>
        ))}
        {visibles.length > MAX_AFFICHES && <p className="menu-info">+{visibles.length - MAX_AFFICHES}… (🔍)</p>}
      </div>
    </>
  );
}
