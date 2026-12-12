// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  BoutonListe : « ⭐ MA LISTE » dans la fiche d'un film. Le film part
//  dans la bibliothèque automatique et se télécharge tout seul.
// =====================================================================
import Icone from "./Icone";
import { useEffect, useState } from "react";
import { ajouterSouhait, listeSouhaits, retirerSouhait } from "../lib/bibliotheque";
import { t } from "../lib/i18n";

type Props = { id: string; titre: string; annee: string | null; affiche: string | null };

export default function BoutonListe(props: Props) {
  const [dedans, setDedans] = useState(false);
  useEffect(() => {
    listeSouhaits().then((l) => setDedans(l.some((s) => s.id === props.id))).catch(() => {});
  }, [props.id]);

  const basculer = async () => {
    if (dedans && !confirm(t("liste.confirmer"))) return;
    await (dedans ? retirerSouhait(props.id) : ajouterSouhait(props)).catch(() => {});
    setDedans(!dedans);
  };

  return (
    <button className={`bouton ${dedans ? "bouton-vert" : "bouton-blanc"}`} onClick={basculer} title={t("liste.aide")}>
      <Icone nom="etoile" taille={18} /> {dedans ? t("liste.dedans") : t("liste.ajouter")}
    </button>
  );
}
