// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  CarteAffiche : une affiche cliquable (film, série, film d'Archive.org).
//  Au survol : un gros bouton ▶. En bas : la progression si déjà commencé.
// =====================================================================
import Icone from "./Icone";
type Props = {
  titre: string;
  image: string | null | undefined;
  sousTitre?: string | null;
  note?: string | null;
  progression?: number; // 0 à 1
  paysage?: boolean; // format large (pour "Continuer à regarder")
  badge?: React.ReactNode;
  onClic: () => void;
  onRetirer?: () => void;
};

export default function CarteAffiche({ titre, image, sousTitre, note, progression, paysage, badge, onClic, onRetirer }: Props) {
  return (
    <div className={`carte-affiche ${paysage ? "paysage" : ""}`}>
      <button className="carte-affiche-image" onClick={onClic} title={titre}>
        {image ? <img src={image} alt="" loading="lazy" /> : <span className="sans-image">{titre}</span>}
        <span className="carte-lecture">▶</span>
        {note && <span className="pastille-note">★ {note}</span>}
        {badge && <span className="pastille-badge">{badge}</span>}
        {progression !== undefined && (
          <span className="carte-progression"><span style={{ width: `${Math.max(3, progression * 100)}%` }} /></span>
        )}
      </button>
      {onRetirer && (
        <button className="carte-retirer" title="Retirer" onClick={onRetirer}><Icone nom="fermer" taille={12} /></button>
      )}
      <strong className="carte-titre" title={titre}>{titre}</strong>
      {sousTitre && <span className="carte-sous-titre">{sousTitre}</span>}
    </div>
  );
}
