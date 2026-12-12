// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Icone : les icônes Icons8 (style « iOS Filled », https://icons8.com).
//  Les PNG sont DANS l'app (src/assets/icones) : rien à télécharger, ça
//  marche hors-ligne. On les affiche comme un « pochoir » (mask CSS) : la
//  forme de l'icône est peinte avec la couleur du texte, donc elle suit
//  tout seule le thème sombre / clair et les boutons allumés.
// =====================================================================
const fichiers = import.meta.glob("../assets/icones/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

export type NomIcone =
  | "play" | "pause" | "recul" | "avance" | "precedent" | "suivant" | "volume" | "volume-bas" | "muet"
  | "sous-titres" | "reglages" | "minuteur" | "playlist" | "aide" | "plein-ecran" | "fermer"
  | "accueil" | "decouvrir" | "bibliotheque" | "liens" | "addons"
  | "recherche" | "dossier" | "soleil" | "lune" | "reduire" | "agrandir" | "epingle" | "poubelle" | "plus"
  | "importer" | "hasard" | "tele" | "iptv" | "coeur" | "etoile" | "bande-annonce" | "palette" | "qualite"
  | "web" | "torrent" | "coller" | "grille";

export default function Icone({ nom, taille = 20 }: { nom: NomIcone; taille?: number }) {
  const url = `url("${fichiers[`../assets/icones/${nom}.png`]}")`;
  return <span className="icone" aria-hidden style={{ width: taille, height: taille, WebkitMaskImage: url, maskImage: url }} />;
}
