// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  BarreTitre : la barre du haut (la fenêtre n'a plus celle de Windows).
//  On peut la saisir pour déplacer la fenêtre (data-tauri-drag-region).
//  Au milieu : la barre de recherche qui comprend tout (titre, magnet…).
// =====================================================================
import Icone from "./Icone";
import { useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { estUnTorrent } from "../lib/demarrage";
import { t } from "../lib/i18n";
import { changerTheme, useTheme } from "../lib/theme";

type Props = {
  onRecherche: (texte: string) => void;
  onTorrent: (source: string) => void;
  onOuvrirFichier: () => void;
};

export default function BarreTitre({ onRecherche, onTorrent, onOuvrirFichier }: Props) {
  const [saisie, setSaisie] = useState("");
  const fenetre = getCurrentWindow();
  const theme = useTheme();

  const valider = () => {
    const texte = saisie.trim();
    if (!texte) return;
    if (estUnTorrent(texte)) {
      onTorrent(texte);
      setSaisie("");
    } else {
      onRecherche(texte);
    }
  };

  return (
    <header className="barre-titre" data-tauri-drag-region>
      <div className="barre-titre-marque" data-tauri-drag-region>
        <img src="/logo.png" alt="" data-tauri-drag-region />
        <span data-tauri-drag-region>PROJECT<b>X</b> PLAYER</span>
      </div>

      <form
        className="recherche-globale"
        onSubmit={(e) => {
          e.preventDefault();
          valider();
        }}
      >
        <span className="loupe"><Icone nom="recherche" taille={18} /></span>
        <input
          value={saisie}
          onChange={(e) => setSaisie(e.currentTarget.value)}
          placeholder={t("recherche.placeholder")}
        />
        {saisie && (
          <button type="submit" className="bouton bouton-orange mini">
            {estUnTorrent(saisie) ? t("recherche.lire") : "OK"}
          </button>
        )}
        <button type="button" className="bouton-icone mini" title={t("recherche.ouvrirTorrent")} onClick={onOuvrirFichier}>
          <Icone nom="dossier" taille={18} />
        </button>
      </form>

      <button
        className="bouton-theme"
        title={theme === "sombre" ? t("theme.clair") : t("theme.sombre")}
        onClick={() => changerTheme(theme === "sombre" ? "clair" : "sombre")}
      >
        <Icone nom={theme === "sombre" ? "soleil" : "lune"} taille={22} />
      </button>
      <div className="boutons-fenetre">
        <button title={t("fenetre.reduire")} onClick={() => fenetre.minimize()}><Icone nom="reduire" taille={14} /></button>
        <button title={t("fenetre.agrandir")} onClick={() => fenetre.toggleMaximize()}><Icone nom="agrandir" taille={14} /></button>
        <button title={t("fenetre.fermer")} className="fermer" onClick={() => fenetre.close()}><Icone nom="fermer" taille={14} /></button>
      </div>
    </header>
  );
}
