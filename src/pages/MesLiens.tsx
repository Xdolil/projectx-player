// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Mes liens : tes propres liens de streaming (vidéo HTTP, HLS .m3u8,
//  chaînes IPTV, magnet, .torrent) et tes playlists M3U.
//
//  En haut : les playlists (chacune importée d'un fichier ou d'une
//  adresse) et tes liens à toi. En dessous : les chaînes / vidéos de la
//  playlist choisie, en liste compacte ou en grille, avec recherche et
//  catégories. Un clic lance la lecture ; dans le lecteur, le bouton ☰
//  (touche P) affiche la même playlist pour zapper.
// =====================================================================
import Icone from "../components/Icone";
import { useMemo, useRef, useState } from "react";
import AjoutLiens, { MES_LIENS } from "./AjoutLiens";
import ListeLiens from "./ListeLiens";
import { t } from "../lib/i18n";
import { MonLien, lireLiens, supprimerLien, supprimerPlaylist } from "../lib/liens";
import { cle } from "../lib/stockage";


type Props = { onLire: (l: MonLien) => void; onOuvrirFichier: (f: File) => void };

export default function MesLiens({ onLire, onOuvrirFichier }: Props) {
  const [liens, setLiens] = useState(lireLiens);
  const [filtre, setFiltre] = useState("");
  const [groupe, setGroupe] = useState<string | null>(null);
  const [vue, setVue] = useState<"liste" | "grille">(() => (localStorage.getItem(cle("vue_liens")) === "grille" ? "grille" : "liste"));
  const choixFichier = useRef<HTMLInputElement>(null);

  const playlists = useMemo(() => [...new Set(liens.map((l) => l.playlist).filter(Boolean))] as string[], [liens]);
  const aDesLiensPerso = liens.some((l) => !l.playlist);
  const [playlist, setPlaylist] = useState<string>(() => playlists[0] ?? MES_LIENS);

  const recharger = () => setLiens(lireLiens());

  const dansPlaylist = liens.filter((l) => (playlist === MES_LIENS ? !l.playlist : l.playlist === playlist));
  const groupes = [...new Set(dansPlaylist.map((l) => l.groupe).filter(Boolean))] as string[];
  const visibles = dansPlaylist.filter((l) => (!groupe || l.groupe === groupe) && (!filtre || l.titre.toLowerCase().includes(filtre.toLowerCase())));

  const changerVue = (v: "liste" | "grille") => {
    setVue(v);
    localStorage.setItem(cle("vue_liens"), v);
  };

  return (
    <div className="page-defilante page-padding">
      <h1 className="titre-page">{t("menu.liens").toUpperCase()}</h1>

      {/* ---- Les playlists ---- */}
      <div className="filtres">
        {playlists.map((p) => (
          <button key={p} className={`onglet ${playlist === p ? "actif" : ""}`} onClick={() => { setPlaylist(p); setGroupe(null); }}>
            <Icone nom="iptv" taille={16} /> {p} <small>({liens.filter((l) => l.playlist === p).length})</small>
          </button>
        ))}
        {(aDesLiensPerso || playlists.length === 0) && (
          <button className={`onglet ${playlist === MES_LIENS ? "actif" : ""}`} onClick={() => { setPlaylist(MES_LIENS); setGroupe(null); }}>
            <Icone nom="liens" taille={16} /> {t("menu.liens")}
          </button>
        )}
        <span className="espace" />
        <button className="bouton bouton-orange petit" onClick={() => choixFichier.current?.click()}>{t("liens.ouvrirFichier")}</button>
        <input
          ref={choixFichier}
          type="file"
          accept=".m3u,.m3u8,audio/x-mpegurl"
          hidden
          onChange={(e) => {
            const f = e.currentTarget.files?.[0];
            if (f) onOuvrirFichier(f);
            e.currentTarget.value = "";
          }}
        />
      </div>

      {/* ---- La playlist choisie ---- */}
      {dansPlaylist.length > 0 ? (
        <>
          <div className="filtres">
            <input className="champ court" value={filtre} onChange={(e) => setFiltre(e.currentTarget.value)} placeholder="🔍" />
            {groupes.length > 1 && (
              <select className="selecteur" value={groupe ?? ""} onChange={(e) => setGroupe(e.currentTarget.value || null)}>
                <option value="">{t("liens.toutes")} ({dansPlaylist.length})</option>
                {groupes.map((g) => <option key={g} value={g}>{g} ({dansPlaylist.filter((l) => l.groupe === g).length})</option>)}
              </select>
            )}
            <div className="choix">
              <button className={`onglet petit ${vue === "liste" ? "actif" : ""}`} onClick={() => changerVue("liste")}>{t("liens.liste")}</button>
              <button className={`onglet petit ${vue === "grille" ? "actif" : ""}`} onClick={() => changerVue("grille")}>{t("liens.grille")}</button>
            </div>
            <span className="espace" />
            {visibles[0] && <button className="bouton bouton-orange petit" onClick={() => onLire(visibles[0])}>{t("liens.lireTout")}</button>}
            {playlist !== MES_LIENS && (
              <button
                className="bouton bouton-blanc petit"
                onClick={() => {
                  if (!confirm(`${t("liens.supprimerPlaylist")} « ${playlist} » ?`)) return;
                  supprimerPlaylist(playlist);
                  setPlaylist(MES_LIENS);
                  recharger();
                }}
              >
                {t("liens.supprimerPlaylist")}
              </button>
            )}
          </div>

          <ListeLiens liens={visibles} vue={vue} onLire={onLire} onSupprimer={(id) => { supprimerLien(id); recharger(); }} />
        </>
      ) : (
        <p className="vide gauche">—</p>
      )}

      {/* ---- Ajouter / importer ---- */}
      <AjoutLiens
        onLire={onLire}
        onChange={(playlist) => {
          setPlaylist(playlist);
          recharger();
        }}
      />
    </div>
  );
}
