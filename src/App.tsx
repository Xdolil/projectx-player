// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  App : la coquille de ProjectX Player (structure de Stremio) :
//   [ barre de titre + recherche                          ]
//   [ menu ] [ page : Accueil / Découvrir / Fiche / …     ]
//  Le lecteur s'ouvre en plein écran par-dessus tout.
//  La logique est rangée dans src/app/ (lecture, sources, séries…).
// =====================================================================
import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import LecteurEnCours from "./app/LecteurEnCours";
import Pages from "./app/Pages";
import type { Page } from "./app/types";
import { useGlisserDeposer } from "./app/useGlisserDeposer";
import { useLecture } from "./app/useLecture";
import { useSeries } from "./app/useSeries";
import { useSources } from "./app/useSources";
import BarreLaterale, { NomPage } from "./components/BarreLaterale";
import BarreTitre from "./components/BarreTitre";
import BanniereMiseAJour from "./components/BanniereMiseAJour";
import FenetreDemarrage from "./components/FenetreDemarrage";
import Mascotte from "./components/Mascotte";
import { appliquerCache, appliquerReglages, chargerReglages, tamponDemarrageMo } from "./lib/reglages";
import { chercherMiseAJour, ignorerMiseAJour, type MiseAJour } from "./lib/miseAJour";
import TestConnexion from "./components/TestConnexion";
import { useLangue } from "./lib/i18n";
import { cle } from "./lib/stockage";
import { useTheme } from "./lib/theme";
import "@fontsource/luckiest-guy/400.css";
import "@fontsource/fredoka/400.css";
import "@fontsource/fredoka/600.css";
import "./styles/index.css";

function App() {
  // Quand la langue ou le thème change, toute l'app se redessine.
  const langue = useLangue();
  useTheme();
  const [testConnexion, setTestConnexion] = useState(() => !localStorage.getItem(cle("test_fait")));
  const [maj, setMaj] = useState<MiseAJour | null>(null);
  const [pile, setPile] = useState<Page[]>([{ nom: "accueil" }]); // pour le bouton "retour"
  const [versions, setVersions] = useState({ addons: 0, liens: 0 });
  const choixFichier = useRef<HTMLInputElement>(null);
  const page = pile[pile.length - 1];

  const aller = (p: Page) => setPile((avant) => [...avant.slice(-15), p]);
  const retour = () => setPile((avant) => (avant.length > 1 ? avant.slice(0, -1) : avant));
  const menu = (nom: NomPage) => setPile([{ nom }]);

  const lecture = useLecture();
  const sources = useSources({
    lecture,
    allerMesLiens: () => menu("liens"),
    apresImport: () => setVersions((v) => ({ ...v, liens: v.liens + 1 })),
  });
  const series = useSeries(lecture, sources);
  const glisse = useGlisserDeposer(lecture, sources);

  // Au démarrage : réglages vidéo, tampon, et cache ramené à sa limite.
  useEffect(() => {
    appliquerReglages(chargerReglages());
    invoke("regler_prechargement", { megaOctets: tamponDemarrageMo() });
    appliquerCache(null).catch(() => {});
  }, []);

  // Vérifie GitHub Releases au démarrage, puis toutes les 6 h.
  useEffect(() => {
    const verifier = () => chercherMiseAJour().then((trouvee) => { if (trouvee) setMaj(trouvee); });
    verifier();
    const minuteur = window.setInterval(verifier, 6 * 60 * 60 * 1000);
    return () => window.clearInterval(minuteur);
  }, []);

  const { enLecture, demarrage } = lecture;
  const entreeMenu = page.nom === "fiche" || page.nom === "recherche" ? "" : page.nom;

  return (
    <div className="appli">
      <BarreTitre
        onRecherche={(texte) => aller({ nom: "recherche", texte })}
        onTorrent={(s) => sources.torrent(s)}
        onOuvrirFichier={() => choixFichier.current?.click()}
      />
      <input
        ref={choixFichier}
        type="file"
        accept=".torrent,.m3u,.m3u8,application/x-bittorrent,audio/x-mpegurl"
        hidden
        onChange={(e) => {
          sources.fichier(e.currentTarget.files?.[0]);
          e.currentTarget.value = "";
        }}
      />
      <div className="appli-corps">
        <BarreLaterale active={entreeMenu} onChoix={menu} />
        <main className="appli-page" key={pile.length + page.nom}>
          <Pages
            page={page}
            langue={langue}
            sources={sources}
            versions={versions}
            onAddonsChanges={() => setVersions((v) => ({ ...v, addons: v.addons + 1 }))}
            aller={aller}
            menu={menu}
            retour={retour}
            onTesterConnexion={() => setTestConnexion(true)}
          />
        </main>
      </div>

      {/* Lecteur plein écran, par-dessus tout (comme Stremio) */}
      {enLecture && <LecteurEnCours l={enLecture} lecture={lecture} series={series} />}

      {testConnexion && <TestConnexion onFermer={() => setTestConnexion(false)} />}
      {maj && (
        <BanniereMiseAJour
          maj={maj}
          onFermer={() => {
            ignorerMiseAJour(maj.version);
            setMaj(null);
          }}
        />
      )}
      {glisse && (
        <div className="zone-depot">
          <Mascotte taille={160} />
          <p>{enLecture ? "💬 .SRT / .VTT" : "⚡ .TORRENT · 📡 .M3U · 🎬 VIDÉO"}</p>
        </div>
      )}
      {demarrage && (
        <FenetreDemarrage
          titre={demarrage.titre}
          progression={demarrage.progression}
          erreur={demarrage.erreur}
          note={demarrage.note}
          onFermer={lecture.annulerDemarrage}
        />
      )}
    </div>
  );
}

export default App;
