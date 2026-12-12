// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  CarteStockage : le « Garde-place » — qui prend quoi sur le disque.
//  L'app garde toujours 10 Go libres : le cache rétrécit tout seul et
//  la bibliothèque automatique ne lance pas un film qui ne rentre pas.
// =====================================================================
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { formaterTaille } from "../../lib/memoire";

type Infos = { libre: number; total: number; cache: number; bibliotheque: number; marge: number };

export function CarteStockage() {
  const [infos, setInfos] = useState<Infos | null>(null);
  useEffect(() => {
    const lire = () => invoke<Infos>("infos_stockage").then(setInfos).catch(() => {});
    lire();
    const minuteur = setInterval(lire, 5000);
    return () => clearInterval(minuteur);
  }, []);

  const pct = (o: number) => (infos && infos.total ? `${Math.max(0.6, (o / infos.total) * 100)}%` : "0%");
  const autres = infos ? Math.max(0, infos.total - infos.libre - infos.cache - infos.bibliotheque) : 0;
  const serre = infos !== null && infos.total > 0 && infos.libre < infos.marge;

  return (
    <article className="carte-reglage">
      <h3>💽 GARDE-PLACE</h3>
      <p>
        ProjectX Player garde <strong>toujours 10 Go libres</strong> sur ton disque : si la place manque, le cache de streaming
        rétrécit tout seul, et « Ma liste » attend qu'il y ait de la place avant de télécharger un film.
      </p>
      {infos === null ? (
        <p>…</p>
      ) : (
        <>
          <div className="barre-disque" title="Disque">
            <span className="autres" style={{ width: pct(autres) }} />
            <span className="cache" style={{ width: pct(infos.cache) }} />
            <span className="liste" style={{ width: pct(infos.bibliotheque) }} />
          </div>
          <ul className="legende-disque">
            <li><i className="cache" /> Cache de streaming : <strong>{formaterTaille(infos.cache)}</strong></li>
            <li><i className="liste" /> Ma liste + films épinglés : <strong>{formaterTaille(infos.bibliotheque)}</strong></li>
            <li><i className="autres" /> Autres fichiers du PC : {formaterTaille(autres)}</li>
            <li><i /> Libre : <strong>{formaterTaille(infos.libre)}</strong> / {formaterTaille(infos.total)}</li>
          </ul>
          <p className={serre ? "erreur-texte" : "ok-texte"}>
            {serre ? "⚠ Moins de 10 Go libres : le cache se vide pour te rendre de la place." : "✔ Ton disque a de la marge."}
          </p>
        </>
      )}
    </article>
  );
}
