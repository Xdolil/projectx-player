// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Pages : la page affichée à droite du menu (Accueil, Découvrir…).
// =====================================================================
import Addons from "../components/Addons";
import type { NomPage } from "../components/BarreLaterale";
import Reglages from "../components/reglages/Reglages";
import { t } from "../lib/i18n";
import type { MetaApercu } from "../lib/stremio";
import Accueil from "../pages/Accueil";
import Decouvrir from "../pages/Decouvrir";
import Fiche from "../pages/fiche/Fiche";
import MesLiens from "../pages/MesLiens";
import PageBibliotheque from "../pages/PageBibliotheque";
import Recherche from "../pages/Recherche";
import type { Page } from "./types";
import type { Sources } from "./useSources";

type Props = {
  page: Page;
  langue: string;
  sources: Sources;
  versions: { addons: number; liens: number };
  onAddonsChanges: () => void;
  aller: (p: Page) => void;
  menu: (nom: NomPage) => void;
  retour: () => void;
  onTesterConnexion: () => void;
};

export default function Pages({ page, langue, sources: s, versions, onAddonsChanges, aller, menu, retour, onTesterConnexion }: Props) {
  const ouvrirFiche = (m: MetaApercu) => aller({ nom: "fiche", apercu: m });

  switch (page.nom) {
    case "accueil":
      return (
        <Accueil
          versionAddons={versions.addons}
          onOuvrirFiche={ouvrirFiche}
          onLireArchive={s.archive}
          onReprendre={s.reprendre}
          onVoirTout={(c) => aller({ nom: "decouvrir", initial: c })}
          onLireLien={s.lien}
          onToutesMesLiens={() => menu("liens")}
        />
      );
    case "decouvrir":
      return (
        <Decouvrir
          key={"initial" in page && page.initial ? page.initial.id + page.initial.type : "decouvrir"}
          versionAddons={versions.addons}
          initial={"initial" in page ? page.initial : null}
          onOuvrirFiche={ouvrirFiche}
        />
      );
    case "recherche":
      return <Recherche texte={page.texte} onOuvrirFiche={ouvrirFiche} onLireArchive={s.archive} />;
    case "fiche":
      return <Fiche key={page.apercu.id + langue} apercu={page.apercu} onLire={s.flux} onOuvrirFiche={ouvrirFiche} onRetour={retour} />;
    case "bibliotheque":
      return <PageBibliotheque onOuvrirFiche={ouvrirFiche} onReprendre={s.reprendre} onLireTorrent={s.bibliotheque} onLireSouhait={s.souhait} />;
    case "liens":
      return <MesLiens key={versions.liens} onLire={s.lien} onOuvrirFichier={s.fichier} />;
    case "addons":
      return (
        <div className="page-defilante page-padding">
          <h1 className="titre-page">{t("menu.addons").toUpperCase()}</h1>
          <p className="aide-page">
            Compatibles Stremio : colle l'adresse du <code>manifest.json</code> d'un addon pour l'installer.
          </p>
          <Addons onChangement={onAddonsChanges} />
        </div>
      );
    case "reglages":
      return (
        <div className="page-defilante page-padding">
          <h1 className="titre-page">{t("reglages.titre")}</h1>
          <Reglages onTesterConnexion={onTesterConnexion} />
        </div>
      );
  }
}
