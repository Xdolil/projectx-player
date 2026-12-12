// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Bibliotheque : la liste des torrents (cache de streaming + gardés).
//  On redemande la liste à Rust toutes les 2 secondes.
// =====================================================================
import Icone from "./Icone";
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { formaterTaille } from "../lib/memoire";

export type TorrentInfo = {
  id: number;
  nom: string;
  progression: number;
  taille_octets: number;
  vitesse_mbps: number;
  pairs: number;
  termine: boolean;
  erreur: string | null;
  url: string | null;
  garde: boolean;
};

type Props = { onLire: (t: TorrentInfo) => void };

export default function Bibliotheque({ onLire }: Props) {
  const [torrents, setTorrents] = useState<TorrentInfo[]>([]);

  const charger = () => invoke<TorrentInfo[]>("liste_torrents").then(setTorrents).catch(() => {});
  useEffect(() => {
    charger();
    const minuteur = setInterval(charger, 2000);
    return () => clearInterval(minuteur);
  }, []);

  const supprimer = async (t: TorrentInfo) => {
    if (!confirm(`Supprimer « ${t.nom} » et ses fichiers du disque ?`)) return;
    await invoke("supprimer_torrent", { id: t.id, supprimerFichiers: true });
    setTorrents((liste) => liste.filter((x) => x.id !== t.id));
  };

  const garder = async (t: TorrentInfo) => {
    await invoke("garder_torrent", { id: t.id, garder: !t.garde });
    charger();
  };

  if (torrents.length === 0) {
    return <p className="vide gauche">Aucun torrent sur le disque. 🎉</p>;
  }

  return (
    <ul className="bibliotheque">
      {torrents.map((t) => (
        <li key={t.id} className="ligne-torrent">
          <div className="ligne-torrent-infos">
            <strong title={t.nom}>
              {t.nom} <span className={`pastille petit ${t.garde ? "integre" : ""}`}>{t.garde ? <><Icone nom="epingle" taille={12} /> GARDÉ</> : "CACHE"}</span>
            </strong>
            <span className="details">
              {formaterTaille(t.taille_octets)}
              {" · "}
              {t.termine ? "✔ COMPLET" : `${t.progression.toFixed(1)} %`}
              {!t.termine && t.vitesse_mbps > 0 && ` · ${t.vitesse_mbps.toFixed(1)} Mo/s · ${t.pairs} pairs`}
            </span>
            {t.erreur && <span className="erreur-texte">{t.erreur}</span>}
            <div className="jauge"><div style={{ width: `${t.progression}%` }} /></div>
          </div>
          <button className="bouton bouton-orange petit" disabled={!t.url} onClick={() => onLire(t)}>▶ LIRE</button>
          <button className="bouton bouton-blanc petit" onClick={() => garder(t)} title={t.garde ? "Ne plus garder" : "Garder sur le disque"}>
            <Icone nom="epingle" taille={18} />
          </button>
          <button className="bouton bouton-blanc petit" onClick={() => supprimer(t)} title="Supprimer"><Icone nom="poubelle" taille={18} /></button>
        </li>
      ))}
    </ul>
  );
}
