// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  i18n.ts : ProjectX Player en plusieurs langues
//
//  t("cle") renvoie le texte dans la langue choisie. Les textes sont
//  rangés par langue dans fr.ts, en.ts, es.ts, ar.ts ; une clé absente retombe sur le français.
//  L'arabe s'écrit de droite à gauche : on bascule la page en "rtl".
// =====================================================================
import { useSyncExternalStore } from "react";
import { cle } from "../stockage";
import { ar } from "./ar";
import { en } from "./en";
import { es } from "./es";
import { Cles, Dictionnaire, fr } from "./fr";

export type Langue = "fr" | "en" | "es" | "ar";
export const LANGUES: { code: Langue; nom: string; drapeau: string }[] = [
  { code: "fr", nom: "Français", drapeau: "🇫🇷" },
  { code: "en", nom: "English", drapeau: "🇬🇧" },
  { code: "es", nom: "Español", drapeau: "🇪🇸" },
  { code: "ar", nom: "العربية", drapeau: "🇲🇦" },
];

const DICTIONNAIRES: Record<Langue, Dictionnaire> = { fr, en, es, ar };

// --- La langue choisie, partagée par toute l'app ---
const ecouteurs = new Set<() => void>();
function langueDepart(): Langue {
  const enregistree = localStorage.getItem(cle("langue")) as Langue | null;
  if (enregistree && DICTIONNAIRES[enregistree]) return enregistree;
  // Langue principale : anglais (le choix sauvegardé reste prioritaire).
  return "en";
}
let langueActuelle: Langue = langueDepart();

function appliquerDirection() {
  document.documentElement.lang = langueActuelle;
  document.documentElement.dir = langueActuelle === "ar" ? "rtl" : "ltr";
}
appliquerDirection();

export function langue(): Langue {
  return langueActuelle;
}

export function changerLangue(l: Langue) {
  langueActuelle = l;
  localStorage.setItem(cle("langue"), l);
  appliquerDirection();
  ecouteurs.forEach((f) => f());
}

/** Traduit une clé dans la langue en cours (repli : anglais, puis français). */
export function t(cle: Cles): string {
  return DICTIONNAIRES[langueActuelle][cle] ?? en[cle] ?? fr[cle];
}

/** Hook React : le composant se redessine quand la langue change. */
export function useLangue(): Langue {
  return useSyncExternalStore(
    (f) => {
      ecouteurs.add(f);
      return () => ecouteurs.delete(f);
    },
    () => langueActuelle,
  );
}
