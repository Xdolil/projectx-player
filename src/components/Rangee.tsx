// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Rangee : une ligne d'affiches qui défile horizontalement (Accueil).
// =====================================================================
import { ReactNode, useRef } from "react";
import { t } from "../lib/i18n";

type Props = { titre: string; sousTitre?: string; onVoirTout?: () => void; children: ReactNode };

export default function Rangee({ titre, sousTitre, onVoirTout, children }: Props) {
  const piste = useRef<HTMLDivElement>(null);
  const defiler = (sens: number) => piste.current?.scrollBy({ left: sens * piste.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section className="rangee-accueil">
      <div className="rangee-entete">
        <h2>{titre}</h2>
        {sousTitre && <span className="rangee-sous-titre">{sousTitre}</span>}
        <span className="espace" />
        {onVoirTout && <button className="lien" onClick={onVoirTout}>{t("commun.voirTout")}</button>}
        <button className="bouton-icone mini" onClick={() => defiler(-1)}>◀</button>
        <button className="bouton-icone mini" onClick={() => defiler(1)}>▶</button>
      </div>
      <div className="rangee-piste" ref={piste}>{children}</div>
    </section>
  );
}
