// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  useSources : toutes les façons de lancer une vidéo
//   torrent / magnet · film Archive.org · source d'addon (avec plan B)
//   lien de "Mes liens" · playlist .m3u · reprise · fichier choisi
// =====================================================================
import type { TorrentInfo } from "../components/Bibliotheque";
import type { Film } from "../lib/archive";
import type { Souhait } from "../lib/bibliotheque";
import { demarrerAvecProgression, nomDansMagnet } from "../lib/demarrage";
import { t } from "../lib/i18n";
import { MonLien, estFluxHls, genreLien, importerM3U, lireLiens, nomPlaylist } from "../lib/liens";
import type { EntreeHistorique } from "../lib/memoire";
import type { Flux } from "../lib/stremio";
import type { ContexteLecture } from "../pages/fiche/Fiche";
import { EXTENSIONS_PLAYLIST, InfosSansSource } from "./types";
import type { Lecture } from "./useLecture";

type Options = { lecture: Lecture; allerMesLiens: () => void; apresImport: () => void };

export function useSources({ lecture, allerMesLiens, apresImport }: Options) {
  const { lire, demarrer, setDemarrage, jeton, relanceReelle, erreur } = lecture;
  const prep = demarrerAvecProgression;

  const torrent = (source: string, titre = nomDansMagnet(source) ?? "Torrent") =>
    demarrer(titre, (p) => prep("demarrer_torrent", { source }, p), { titre, cle: `torrent:${source}`, relance: { genre: "torrent", source } });

  const archive = (f: Film) =>
    demarrer(f.titre, (p) => prep("lire_film", { identifiant: f.identifiant }, p), {
      titre: f.titre,
      sousTitre: f.annee ?? undefined,
      cle: `archive:${f.identifiant}`,
      affiche: f.affiche,
      fond: f.affiche,
      relance: { genre: "archive", identifiant: f.identifiant },
    });

  /** Source d'addon. Si elle est morte, on essaie les suivantes (plan B automatique). */
  function flux(premier: Flux, c: ContexteLecture, suivantes: Flux[] = []) {
    const candidates = [premier, ...suivantes];
    const monJeton = jeton.current + 1;
    return demarrer(
      c.sousTitre ? `${c.titre} · ${c.sousTitre}` : c.titre,
      async (p) => {
        for (let i = 0; i < candidates.length; i++) {
          const derniere = i === candidates.length - 1;
          try {
            const pret = await prep("lire_flux", { flux: candidates[i], attenteMaxS: derniere ? null : 45 }, p);
            relanceReelle.current = { genre: "flux", flux: candidates[i] };
            return pret;
          } catch (e) {
            if (derniere || jeton.current !== monJeton) throw e;
            setDemarrage((d) => d && { ...d, progression: null, note: `${t("demarrage.secours")} (${i + 2}/${candidates.length})` });
          }
        }
        throw new Error("Aucune source");
      },
      { ...c, relance: { genre: "flux", flux: premier } },
    );
  }

  /** Un de "Mes liens" : torrent → moteur torrent ; vidéo / HLS / IPTV → lecture directe. */
  function lien(l: MonLien) {
    if (genreLien(l.url) === "torrent") return void torrent(l.url, l.titre);
    lire(l.url, "http", { titre: l.titre, sousTitre: l.groupe, cle: `lien:${l.url}`, affiche: l.image, fond: l.image, relance: { genre: "direct", source: l.url, mode: "http" }, lien: l });
  }

  /** Un .m3u / .m3u8 : une liste de chaînes est importée puis lancée ; un flux HLS est lu. */
  function m3u(contenu: string, nomFichier: string, chemin?: string) {
    if (estFluxHls(contenu)) {
      if (chemin) lire(chemin, "fichier", { titre: nomFichier, cle: `fichier:${chemin}`, relance: { genre: "direct", source: chemin, mode: "fichier" } });
      else erreur(nomFichier, "Glisse ce fichier .m3u8 sur la fenêtre pour le lire.");
      return;
    }
    const playlist = nomPlaylist(nomFichier);
    importerM3U(contenu, playlist);
    apresImport();
    const premier = lireLiens().find((l) => l.playlist === playlist);
    if (!premier) return erreur(nomFichier, "Aucun lien trouvé dans ce fichier.");
    allerMesLiens();
    lien(premier);
  }

  /** "Continuer à regarder" : la même source, au même endroit. */
  function reprendre(e: EntreeHistorique) {
    const infos: InfosSansSource = { titre: e.titre, sousTitre: e.sousTitre, cle: e.cle, affiche: e.affiche, fond: e.fond, meta: e.meta, relance: e.relance };
    const r = e.relance;
    if (r.genre === "flux") demarrer(e.titre, (p) => prep("lire_flux", { flux: r.flux }, p), infos);
    else if (r.genre === "archive") demarrer(e.titre, (p) => prep("lire_film", { identifiant: r.identifiant }, p), infos);
    else if (r.genre === "torrent") demarrer(e.titre, (p) => prep("demarrer_torrent", { source: r.source }, p), infos);
    else if (r.source) lire(r.source, r.mode, infos);
  }

  const bibliotheque = (tr: TorrentInfo) =>
    tr.url && lire(tr.url, "torrent", { titre: tr.nom, cle: `biblio:${tr.nom}`, relance: { genre: "direct", source: tr.url, mode: "torrent" } });

  const souhait = (s: Souhait) =>
    s.url && lire(s.url, s.mode, { titre: s.titre, cle: s.id, affiche: s.affiche, meta: { id: s.id, type: "movie" }, relance: { genre: "direct", source: s.url, mode: s.mode } });

  /** Bouton "Ouvrir" : un .torrent ou une playlist .m3u / .m3u8. */
  async function fichier(f: File | undefined) {
    if (!f) return;
    if (EXTENSIONS_PLAYLIST.test(f.name)) return m3u(await f.text(), f.name);
    const octets = Array.from(new Uint8Array(await f.arrayBuffer()));
    const titre = f.name.replace(/\.torrent$/i, "");
    demarrer(titre, (p) => prep("ouvrir_torrent_octets", { octets }, p), { titre, cle: `fichier-torrent:${f.name}`, relance: { genre: "direct", source: "", mode: "torrent" } });
  }

  return { torrent, archive, flux, lien, m3u, reprendre, bibliotheque, souhait, fichier };
}

export type Sources = ReturnType<typeof useSources>;
