// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  AjoutLiens : ajouter un lien à la main, ou importer une playlist M3U
//  (par son adresse ou en collant son contenu).
// =====================================================================
import Icone from "../components/Icone";
import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { MonLien, ajouterLien, importerM3U, nomPlaylist } from "../lib/liens";

/** La "playlist" des liens ajoutés à la main. */
export const MES_LIENS = "__mes_liens__";

type Props = { onLire: (l: MonLien) => void; onChange: (playlist: string) => void };

export default function AjoutLiens({ onLire, onChange }: Props) {
  const [titre, setTitre] = useState("");
  const [url, setUrl] = useState("");
  const [image, setImage] = useState("");
  const [m3u, setM3u] = useState("");
  const [message, setMessage] = useState("");

  function ajouter() {
    if (!url.trim()) return;
    ajouterLien(titre, url, image);
    setTitre("");
    setUrl("");
    setImage("");
    setMessage("✔");
    onChange(MES_LIENS);
  }

  async function importer() {
    const texte = m3u.trim();
    if (!texte) return;
    try {
      // Une adresse de playlist : on la télécharge. Sinon : c'est le contenu collé.
      const estAdresse = /^https?:\/\//.test(texte) && !texte.includes("\n");
      const contenu = estAdresse ? await invoke<string>("telecharger_sous_titres", { url: texte }) : texte;
      const nom = estAdresse ? nomPlaylist(texte) : `Playlist ${new Date().toLocaleDateString()}`;
      const n = importerM3U(contenu, nom);
      setMessage(n > 0 ? `✔ ${n}` : "0");
      setM3u("");
      onChange(nom);
    } catch (e) {
      setMessage("❌ " + String(e));
    }
  }

  return (
    <>
        <div className="grille-reglages ajout-liens">
          <article className="carte-reglage">
            <h3><Icone nom="plus" taille={20} /> AJOUTER UN LIEN</h3>
            <input className="champ" value={titre} onChange={(e) => setTitre(e.currentTarget.value)} placeholder="Titre" />
            <input className="champ" value={url} onChange={(e) => setUrl(e.currentTarget.value)} placeholder="https://…/video.mp4 · …m3u8 · magnet:?… · url|User-Agent=…" />
            <input className="champ" value={image} onChange={(e) => setImage(e.currentTarget.value)} placeholder="Image (facultatif)" />
            <div className="choix">
              <button className="bouton bouton-orange petit" onClick={ajouter} disabled={!url.trim()}>+ AJOUTER</button>
              <button className="bouton bouton-blanc petit" disabled={!url.trim()} onClick={() => onLire({ id: "essai", titre: titre || url, url, ajoute: 0 })}>▶ ESSAYER</button>
            </div>
          </article>

          <article className="carte-reglage">
            <h3><Icone nom="coller" taille={20} /> IMPORTER UNE PLAYLIST M3U</h3>
            <p>Adresse d'une playlist .m3u, ou son contenu (#EXTM3U…). Noms, logos, catégories et options (#EXTVLCOPT) sont repris.</p>
            <textarea className="champ zone-texte" value={m3u} onChange={(e) => setM3u(e.currentTarget.value)} placeholder={"https://…/liste.m3u\n#EXTM3U\n#EXTINF:-1 tvg-logo=\"…\" group-title=\"Films\",Ma chaîne\nhttps://…"} />
            <div className="choix">
              <button className="bouton bouton-orange petit" onClick={importer} disabled={!m3u.trim()}><Icone nom="importer" taille={16} /> IMPORTER</button>
              {message && <span className="ok-texte">{message}</span>}
            </div>
          </article>
        </div>
    </>
  );
}
