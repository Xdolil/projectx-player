// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  ListeLiens : les liens d'une playlist, en liste compacte (pratique
//  pour des centaines de chaînes IPTV) ou en grille.
// =====================================================================
import Icone from "../components/Icone";
import CarteAffiche from "../components/CarteAffiche";
import { MonLien, genreLien } from "../lib/liens";

const ICONE = { torrent: "torrent", hls: "iptv", video: "web" } as const;
const MAX_AFFICHES = 500;

type Props = { liens: MonLien[]; vue: "liste" | "grille"; onLire: (l: MonLien) => void; onSupprimer: (id: string) => void };

export default function ListeLiens({ liens, vue, onLire, onSupprimer }: Props) {
  return (
    <>
      {vue === "liste" ? (
        <ul className="liste-chaines">
          {liens.slice(0, MAX_AFFICHES).map((l, i) => (
            <li key={l.id}>
              <button className="chaine" onClick={() => onLire(l)}>
                <span className="chaine-numero">{i + 1}</span>
                {l.image ? <img src={l.image} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = "hidden")} /> : <span className="chaine-logo-vide"><Icone nom={ICONE[genreLien(l.url)]} taille={22} /></span>}
                <span className="chaine-texte">
                  <strong>{l.titre}</strong>
                  {l.groupe && <small>{l.groupe}</small>}
                </span>
                <span className="chaine-lire">▶</span>
              </button>
              <button className="chaine-supprimer" title="✕" onClick={() => onSupprimer(l.id)}><Icone nom="fermer" taille={12} /></button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="grille-paysage">
          {liens.slice(0, MAX_AFFICHES).map((l) => (
            <CarteAffiche
              key={l.id}
              paysage
              titre={l.titre}
              image={l.image}
              sousTitre={l.groupe}
              badge={<Icone nom={ICONE[genreLien(l.url)]} taille={14} />}
              onClic={() => onLire(l)}
              onRetirer={() => onSupprimer(l.id)}
            />
          ))}
        </div>
      )}
      {liens.length > MAX_AFFICHES && <p className="aide-page">+{liens.length - MAX_AFFICHES}… (🔍)</p>}
    </>
  );
}
