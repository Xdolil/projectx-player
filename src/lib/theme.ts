// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  theme.ts : mode clair (cartoon crème) ou mode cinéma (sombre)
// =====================================================================
import { useSyncExternalStore } from "react";
import { cle } from "./stockage";

export type Theme = "clair" | "sombre";
const ecouteurs = new Set<() => void>();

function depart(): Theme {
  const t = localStorage.getItem(cle("theme"));
  if (t === "clair" || t === "sombre") return t;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "sombre" : "clair";
}
let actuel: Theme = depart();
document.documentElement.dataset.theme = actuel;

export function changerTheme(t: Theme) {
  actuel = t;
  localStorage.setItem(cle("theme"), t);
  document.documentElement.dataset.theme = t;
  ecouteurs.forEach((f) => f());
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (f) => {
      ecouteurs.add(f);
      return () => ecouteurs.delete(f);
    },
    () => actuel,
  );
}
