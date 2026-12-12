// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  sousTitres.ts : lire les fichiers de sous-titres (SRT et WebVTT)
//  et trouver la phrase à afficher à un instant donné.
// =====================================================================

export type Replique = { debut: number; fin: number; texte: string };

/** "00:01:02,500" ou "01:02.500" → secondes. */
function lireTemps(t: string): number {
  const morceaux = t.trim().replace(",", ".").split(":").map(Number);
  return morceaux.reduce((total, m) => total * 60 + m, 0);
}

/** Enlève les balises de mise en forme : <i>, <font>, {\an8}… */
function nettoyer(texte: string) {
  return texte
    .replace(/\{\\[^}]*\}/g, "")
    .replace(/<\/?(?!br)[^>]+>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .trim();
}

/** Lit un fichier SRT ou WebVTT et renvoie les répliques triées. */
export function lireSousTitres(contenu: string): Replique[] {
  const repliques: Replique[] = [];
  const blocs = contenu.replace(/\r/g, "").split(/\n{2,}/);
  for (const bloc of blocs) {
    const lignes = bloc.split("\n");
    const iTemps = lignes.findIndex((l) => l.includes("-->"));
    if (iTemps < 0) continue;
    const [debut, fin] = lignes[iTemps].split("-->").map((t) => t.trim().split(/\s+/)[0]);
    const texte = nettoyer(lignes.slice(iTemps + 1).join("\n"));
    if (texte) repliques.push({ debut: lireTemps(debut), fin: lireTemps(fin), texte });
  }
  return repliques.sort((a, b) => a.debut - b.debut);
}

/** Les répliques à afficher à l'instant `t` (recherche rapide par dichotomie). */
export function repliquesA(repliques: Replique[], t: number): string[] {
  let bas = 0;
  let haut = repliques.length;
  while (bas < haut) {
    const milieu = (bas + haut) >> 1;
    if (repliques[milieu].debut <= t) bas = milieu + 1;
    else haut = milieu;
  }
  const resultat: string[] = [];
  // On regarde un peu en arrière : deux répliques peuvent se chevaucher.
  for (let i = bas - 1; i >= 0 && i >= bas - 6; i--) {
    if (repliques[i].fin > t) resultat.unshift(repliques[i].texte);
  }
  return resultat;
}

const LANGUES: Record<string, string> = {
  fre: "Français", fra: "Français", fr: "Français",
  eng: "Anglais", en: "Anglais",
  spa: "Espagnol", es: "Espagnol",
  ger: "Allemand", deu: "Allemand", de: "Allemand",
  ita: "Italien", it: "Italien",
  por: "Portugais", pob: "Portugais (Brésil)", pt: "Portugais",
  ara: "Arabe", ar: "Arabe",
  dut: "Néerlandais", nld: "Néerlandais",
  rus: "Russe", ru: "Russe",
  tur: "Turc", tr: "Turc",
  jpn: "Japonais", ja: "Japonais",
  chi: "Chinois", zho: "Chinois",
  kor: "Coréen", pol: "Polonais", rum: "Roumain", ron: "Roumain",
  gre: "Grec", ell: "Grec", heb: "Hébreu", hin: "Hindi", swe: "Suédois",
  und: "Inconnue",
};

export function nomLangue(code: string | null | undefined) {
  if (!code) return "Langue inconnue";
  return LANGUES[code.toLowerCase()] ?? code.toUpperCase();
}

/** Les langues à proposer en premier (celle du système, puis le français, puis l'anglais). */
export function prioriteLangue(code: string) {
  const c = code.toLowerCase();
  if (["fre", "fra", "fr"].includes(c)) return 0;
  if (["eng", "en"].includes(c)) return 1;
  return 2;
}
