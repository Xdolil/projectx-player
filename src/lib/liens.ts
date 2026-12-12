// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  liens.ts : "Mes liens", tes propres liens de streaming et tes playlists
//
//  Un lien = une adresse (vidéo HTTP, flux HLS .m3u8, chaîne IPTV, magnet,
//  .torrent) avec un titre. On peut importer une playlist M3U entière (le
//  format des listes IPTV : #EXTINF avec le nom, le logo et la catégorie
//  de chaque chaîne). Les options #EXTVLCOPT (User-Agent, Referer…) sont
//  ajoutées à l'adresse façon Kodi : "url|User-Agent=…&Referer=…".
// =====================================================================
import { cle } from "./stockage";

const CLE = cle("mes_liens");

export type MonLien = {
  id: string;
  titre: string;
  url: string;
  image?: string;
  groupe?: string; // catégorie (group-title des M3U)
  playlist?: string; // nom de la playlist importée (fichier ou adresse)
  ajoute: number;
};

export function lireLiens(): MonLien[] {
  try {
    return JSON.parse(localStorage.getItem(CLE) ?? "[]");
  } catch {
    return [];
  }
}

function enregistrer(liens: MonLien[]) {
  localStorage.setItem(CLE, JSON.stringify(liens));
}

const nouvelId = () => Math.random().toString(36).slice(2, 10);

export function ajouterLien(titre: string, url: string, image?: string, groupe?: string) {
  const liens = lireLiens();
  liens.unshift({ id: nouvelId(), titre: titre.trim() || url, url: url.trim(), image: image?.trim() || undefined, groupe, ajoute: Date.now() });
  enregistrer(liens);
}

export function supprimerLien(id: string) {
  enregistrer(lireLiens().filter((l) => l.id !== id));
}

/** Supprime tous les liens d'une playlist importée. */
export function supprimerPlaylist(nom: string) {
  enregistrer(lireLiens().filter((l) => l.playlist !== nom));
}

/** Le genre de lien, pour savoir comment le lire. */
export function genreLien(url: string): "torrent" | "hls" | "video" {
  const u = url.trim().toLowerCase();
  if (u.startsWith("magnet:") || u.split(/[?|]/)[0].endsWith(".torrent") || /^[0-9a-f]{40}$/.test(u)) return "torrent";
  if (u.includes(".m3u8")) return "hls";
  return "video";
}

/** Un contenu .m3u8 qui est un flux HLS à lire directement (et pas une liste de chaînes). */
export function estFluxHls(contenu: string) {
  return /#EXT-X-(TARGETDURATION|STREAM-INF|MEDIA-SEQUENCE)/.test(contenu);
}

type Entree = Omit<MonLien, "id" | "ajoute">;

/** Lit une playlist M3U (#EXTM3U / #EXTINF / #EXTVLCOPT) et renvoie les entrées. */
export function lireM3U(contenu: string, playlist?: string): Entree[] {
  const entrees: Entree[] = [];
  let enCours: { titre?: string; image?: string; groupe?: string; entetes: string[] } = { entetes: [] };
  for (const ligneBrute of contenu.replace(/\r/g, "").split("\n")) {
    const ligne = ligneBrute.trim();
    if (ligne.startsWith("#EXTINF")) {
      const attribut = (nom: string) => ligne.match(new RegExp(`${nom}="([^"]*)"`))?.[1];
      enCours = {
        titre: ligne.substring(ligne.lastIndexOf(",") + 1).trim(),
        image: attribut("tvg-logo"),
        groupe: attribut("group-title"),
        entetes: [],
      };
    } else if (ligne.startsWith("#EXTVLCOPT:")) {
      // ex. #EXTVLCOPT:http-user-agent=Mozilla/5.0  ou  http-referrer=https://site
      const [nom, ...reste] = ligne.slice(11).split("=");
      const valeur = reste.join("=");
      if (nom === "http-user-agent") enCours.entetes.push(`User-Agent=${valeur}`);
      if (nom === "http-referrer" || nom === "http-referer") enCours.entetes.push(`Referer=${valeur}`);
    } else if (ligne && !ligne.startsWith("#")) {
      const url = enCours.entetes.length && !ligne.includes("|") ? `${ligne}|${enCours.entetes.join("&")}` : ligne;
      entrees.push({ titre: enCours.titre || ligne, url, image: enCours.image || undefined, groupe: enCours.groupe || undefined, playlist });
      enCours = { entetes: [] };
    }
  }
  return entrees;
}

/** Importe une playlist ; renvoie le nombre de nouveaux liens. */
export function importerM3U(contenu: string, playlist?: string): number {
  const nouvelles = lireM3U(contenu, playlist);
  const liens = lireLiens();
  const deja = new Set(liens.map((l) => l.url));
  const aAjouter = nouvelles.filter((n) => !deja.has(n.url)).map((n) => ({ ...n, id: nouvelId(), ajoute: Date.now() }));
  // Les playlists gardent leur ordre d'origine (numéros de chaînes).
  enregistrer([...liens, ...aAjouter]);
  return aAjouter.length;
}

/** Les liens de la même playlist (ou de la même catégorie) qu'un lien donné. */
export function voisins(lien: MonLien): MonLien[] {
  const tous = lireLiens();
  if (lien.playlist) return tous.filter((l) => l.playlist === lien.playlist);
  return tous.filter((l) => !l.playlist);
}

/** Le nom de la playlist à partir d'une adresse ou d'un nom de fichier. */
export function nomPlaylist(source: string) {
  const dernier = source.split(/[\\/?#]/).filter(Boolean).pop() ?? source;
  return decodeURIComponent(dernier).replace(/\.(m3u8?|txt)$/i, "") || "Playlist";
}
