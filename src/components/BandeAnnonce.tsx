// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  BandeAnnonce : regarde les bandes-annonces (YouTube) sans quitter l'app.
//  Plusieurs vidéos ? On peut passer de l'une à l'autre.
// =====================================================================
import Icone from "./Icone";
import { useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { t } from "../lib/i18n";

export type Video = { nom: string; cle: string };

type Props = { titre: string; videos: Video[]; onFermer: () => void };

export default function BandeAnnonce({ titre, videos, onFermer }: Props) {
  const [index, setIndex] = useState(0);
  const video = videos[index];

  return (
    <div className="voile" onClick={onFermer}>
      <div className="fenetre fenetre-ba" onClick={(e) => e.stopPropagation()}>
        <div className="ba-entete">
          <h3><Icone nom="bande-annonce" taille={20} /> {titre}</h3>
          <span className="espace" />
          {video && (
            <button className="bouton bouton-blanc petit" onClick={() => openUrl(`https://www.youtube.com/watch?v=${video.cle}`)}>
              {t("ba.youtube")}
            </button>
          )}
          <button className="bouton-icone mini" onClick={onFermer}><Icone nom="fermer" taille={14} /></button>
        </div>
        {video ? (
          <div className="ba-video">
            <iframe
              key={video.cle}
              src={`https://www.youtube-nocookie.com/embed/${video.cle}?autoplay=1&rel=0&modestbranding=1`}
              title={video.nom}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        ) : (
          <p className="vide">{t("ba.aucune")}</p>
        )}
        {videos.length > 1 && (
          <div className="ba-liste">
            {videos.slice(0, 12).map((v, i) => (
              <button key={v.cle} className={`onglet petit ${i === index ? "actif" : ""}`} onClick={() => setIndex(i)} title={v.nom}>
                {v.nom.length > 34 ? v.nom.slice(0, 32) + "…" : v.nom}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
