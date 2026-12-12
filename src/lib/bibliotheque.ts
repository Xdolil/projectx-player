// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  bibliotheque.ts : parler au robot de la bibliothèque automatique
//  (src-tauri/src/bibliotheque/). Films seulement.
// =====================================================================
import { invoke } from "@tauri-apps/api/core";

export type StatutSouhait = "attente" | "recherche" | "telechargement" | "pret" | "introuvable";

export type Souhait = {
  id: string;
  titre: string;
  annee: string | null;
  affiche: string | null;
  statut: StatutSouhait;
  source: string | null;
  message: string | null;
  progression: number; // 0 à 100
  vitesse_mbps: number; // en Mo/s
  url: string | null; // l'adresse à lire quand le film est prêt
  mode: "torrent" | "fichier"; // torrent (librqbit) ou fichier téléchargé en direct
};

export const listeSouhaits = () => invoke<Souhait[]>("biblio_liste");
export const ajouterSouhait = (s: { id: string; titre: string; annee: string | null; affiche: string | null }) => invoke("biblio_ajouter", s);
export const retirerSouhait = (id: string) => invoke("biblio_supprimer", { id });
export const relancerSouhait = (id: string) => invoke("biblio_relancer", { id });
export const limiteBiblio = () => invoke<number>("biblio_limite");
export const reglerLimiteBiblio = (megaOctets: number) => invoke("biblio_regler_limite", { megaOctets });
