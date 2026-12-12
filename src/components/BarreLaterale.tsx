// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  BarreLaterale : le menu à gauche, comme Stremio.
// =====================================================================
import Icone, { NomIcone } from "./Icone";
import Mascotte from "./Mascotte";
import { t } from "../lib/i18n";

export type NomPage = "accueil" | "decouvrir" | "bibliotheque" | "liens" | "addons" | "reglages";

const ENTREES: { page: NomPage; icone: NomIcone; texte: Parameters<typeof t>[0] }[] = [
  { page: "accueil", icone: "accueil", texte: "menu.accueil" },
  { page: "decouvrir", icone: "decouvrir", texte: "menu.decouvrir" },
  { page: "bibliotheque", icone: "bibliotheque", texte: "menu.biblio" },
  { page: "liens", icone: "liens", texte: "menu.liens" },
  { page: "addons", icone: "addons", texte: "menu.addons" },
  { page: "reglages", icone: "reglages", texte: "menu.reglages" },
];

type Props = { active: string; onChoix: (page: NomPage) => void };

export default function BarreLaterale({ active, onChoix }: Props) {
  return (
    <nav className="barre-laterale">
      {ENTREES.map((e) => (
        <button key={e.page} className={`entree-menu ${active === e.page ? "active" : ""}`} onClick={() => onChoix(e.page)}>
          <span className="entree-icone"><Icone nom={e.icone} taille={26} /></span>
          <span className="entree-texte">{t(e.texte)}</span>
        </button>
      ))}
      <div className="barre-laterale-bas">
        <Mascotte taille={54} />
      </div>
    </nav>
  );
}
