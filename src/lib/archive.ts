// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  archive.ts : un film gratuit d'Internet Archive (ce que renvoie la
//  commande Rust `rechercher_films`, voir scraper.rs).
// =====================================================================
export type Film = {
  identifiant: string;
  titre: string;
  annee: string | null;
  description: string;
  affiche: string;
  telechargements: number;
};
