// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  langues.ts : la langue d'une source et le filtre par langue de la
//  liste des sources.
//
//  La langue n'est pas une donnée structurée des addons Stremio : elle
//  est écrite dans le nom/titre ("VF", "VOSTFR", "MULTI", "FRENCH"…).
//  On ne propose une langue que si elle est réellement présente.
// =====================================================================
import { langue, t } from "./i18n";
import type { Flux } from "./stremio";

/** Ce qui est filtré : toutes les sources, un code langue, ou la langue inconnue. */
export type LangueFiltre = string | "toutes" | "inconnue";

/**
 * Motifs testés dans l'ordre (le premier qui répond gagne).
 * Les noms et codes courts sont en MAJUSCULES : les release names écrivent
 * les tags en majuscules, donc « French » ou « It » dans un titre de film
 * ne sont pas pris pour une langue.
 */
const REGLES: [string, RegExp][] = [
  ["vostfr", /vostfr|\bvost\b|\bsubfrench\b|\bsub[- .]?fr\b|\bfrench[- .]?subs?\b/i],
  ["multi", /\bmulti\b|\bmulti[- .]?audio\b/i],
  ["vf", /\bvf[fiq]?\b|truefrench/i],
  ["vf", /\bFRENCH\b|\bFR\b|\bFRAN[CÇ]AIS\b/],
  ["vo", /\bVO\b|\bV\.O\./],
  ["en", /\bENG\b|\bENGLISH\b|\bANGLAIS\b/],
  ["es", /\bSPA\b|\bSPANISH\b|\bESPA[NÑ]OL\b|\bCASTELLANO\b|\bLATINO\b/],
  ["de", /\bGER\b|\bDEU\b|\bGERMAN\b|\bDEUTSCH\b/],
  ["it", /\bITA\b|\bITALIAN\b|\bITALIANO\b/],
  ["ar", /\bARA\b|\bARABIC\b|\bARABE\b/],
  ["ru", /\bRUS\b|\bRUSSIAN\b/],
  ["pt", /\bPOR\b|\bPORTUGUESE\b|\bPORTUGU[ÊE]S\b|\bDUBLADO\b/],
  ["hi", /\bHIN\b|\bHINDI\b/],
  ["ja", /\bJPN\b|\bJAPANESE\b/],
  ["ko", /\bKOR\b|\bKOREAN\b/],
  ["zh", /\bCHI\b|\bZHO\b|\bCHS\b|\bCHT\b|\bCHINESE\b|\bMANDARIN\b|\bCANTONESE\b/],
  ["tr", /\bTUR\b|\bTURKISH\b/],
  ["pl", /\bPOL\b|\bPOLISH\b/],
  ["nl", /\bDUTCH\b|\bNEDERLANDS\b/],
];

/** Ordre d'affichage : français d'abord, inconnue en dernier. */
const ORDRE = ["vf", "vostfr", "multi", "vo", "en", "es", "de", "it", "ar", "ru", "pt", "hi", "ja", "ko", "zh", "tr", "pl", "nl"];

/** Code de la langue audio détectée dans le nom/titre, null si inconnue. */
export function langueDe(f: Flux): string | null {
  const texte = `${f.nom} ${f.titre}`;
  // shortcut: un titre tout en majuscules contenant un nom de langue ("THE FRENCH CONNECTION")
  // est mal étiqueté ; parser les tags de release si ça gêne.
  for (const [code, motif] of REGLES) if (motif.test(texte)) return code;
  return null;
}

/** Un groupe de langue présente dans la liste. */
export type GroupeLangue = { cle: string; code: string | null; nombre: number };

/** Langues réellement disponibles dans `flux`, français d'abord, inconnue en dernier. */
export function languesDisponibles(flux: Flux[]): GroupeLangue[] {
  const compte = new Map<string | null, number>();
  for (const f of flux) {
    const code = langueDe(f);
    compte.set(code, (compte.get(code) ?? 0) + 1);
  }
  const rang = (code: string | null) => (code === null ? ORDRE.length : Math.max(ORDRE.indexOf(code), 0));
  return [...compte.entries()]
    .map(([code, nombre]) => ({ cle: code ?? "inconnue", code, nombre }))
    .sort((a, b) => rang(a.code) - rang(b.code));
}

/** "Français", "VOSTFR"… ; null → langue inconnue (traduit). */
export function labelLangue(code: string | null): string {
  if (code === null) return t("fiche.langueInconnue");
  if (code === "vf") return t("langue.vf");
  if (code === "vostfr") return t("langue.vostfr");
  if (code === "multi") return t("langue.multi");
  if (code === "vo") return t("langue.vo");
  try {
    return new Intl.DisplayNames([langue()], { type: "language" }).of(code) ?? code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

/** Une source passe-t-elle le filtre langue ? */
export function passeFiltreLangue(f: Flux, filtre: LangueFiltre): boolean {
  if (filtre === "toutes") return true;
  const code = langueDe(f);
  return filtre === "inconnue" ? code === null : code === filtre;
}
