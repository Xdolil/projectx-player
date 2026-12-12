// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  stockage.ts : les noms des données gardées par l'app (localStorage)
//
//  L'app s'appelait "VortexPlayer" : ses données étaient rangées sous des
//  noms "vortex_…". Elle s'appelle maintenant ProjectX Player ("projectx_…").
//  Au premier lancement après le changement de nom, on recopie les anciennes
//  données sous les nouveaux noms : rien n'est perdu (liens, historique…).
// =====================================================================
const PREFIXE = "projectx_";
const ANCIEN_PREFIXE = "vortex_";

/** Le nom complet d'une donnée : cle("historique") → "projectx_historique". */
export function cle(nom: string) {
  return PREFIXE + nom;
}

/** Recopie une seule fois les anciennes données "vortex_…" vers "projectx_…". */
export function migrerAnciensNoms() {
  if (localStorage.getItem(cle("migration_nom"))) return;
  const anciens: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith(ANCIEN_PREFIXE)) anciens.push(k);
  }
  for (const k of anciens) {
    const nouveau = PREFIXE + k.slice(ANCIEN_PREFIXE.length);
    if (localStorage.getItem(nouveau) === null) localStorage.setItem(nouveau, localStorage.getItem(k) ?? "");
  }
  localStorage.setItem(cle("migration_nom"), "1");
}

// La migration doit passer AVANT que les autres modules lisent leurs données.
migrerAnciensNoms();
