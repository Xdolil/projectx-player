// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Banniere : le grand carrousel en haut de l'accueil (idée de Streambert).
//  Il change de film toutes les 8 secondes ; les points permettent de choisir.
// =====================================================================
import { useEffect, useState } from "react";
import type { MetaApercu } from "../lib/stremio";
import { t } from "../lib/i18n";

type Props = { metas: MetaApercu[]; onOuvrir: (m: MetaApercu) => void };

export default function Banniere({ metas, onOuvrir }: Props) {
  const [index, setIndex] = useState(0);
  const liste = metas.filter((m) => m.fond).slice(0, 6);

  useEffect(() => {
    if (liste.length < 2) return;
    const minuteur = setInterval(() => setIndex((i) => (i + 1) % liste.length), 8000);
    return () => clearInterval(minuteur);
  }, [liste.length]);

  if (liste.length === 0) return <div className="banniere banniere-vide" />;
  const m = liste[index % liste.length];

  return (
    <section className="banniere">
      {liste.map((x, i) => (
        <div key={x.id} className={`banniere-fond ${i === index % liste.length ? "visible" : ""}`} style={{ backgroundImage: `url(${x.fond})` }} />
      ))}
      <div className="banniere-degrade" />
      <div className="banniere-contenu" key={m.id}>
        <span className="pastille">{m.type === "series" ? t("commun.serie") : t("commun.film")}</span>
        {m.logo ? <img className="banniere-logo" src={m.logo} alt={m.nom} onError={(e) => (e.currentTarget.style.display = "none")} /> : null}
        <h1 className="banniere-titre">{m.nom}</h1>
        <div className="pastilles gauche">
          {m.annee && <span className="pastille">{m.annee}</span>}
          {m.note && <span className="pastille">★ {m.note}</span>}
          {m.genres.slice(0, 3).map((g) => <span key={g} className="pastille">{g}</span>)}
        </div>
        <p className="banniere-description">{m.description}</p>
        <div className="banniere-actions">
          <button className="bouton bouton-orange" onClick={() => onOuvrir(m)}>{t("commun.regarder")}</button>
          <button className="bouton bouton-blanc" onClick={() => onOuvrir(m)}>{t("commun.plusInfos")}</button>
        </div>
      </div>
      <div className="banniere-points">
        {liste.map((x, i) => (
          <button key={x.id} className={i === index % liste.length ? "actif" : ""} onClick={() => setIndex(i)} />
        ))}
      </div>
    </section>
  );
}
