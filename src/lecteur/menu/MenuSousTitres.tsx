// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  MenuSousTitres : choisir les sous-titres (intégrés, addons, fichier).
// =====================================================================
import { t } from "../../lib/i18n";
import { nomLangue, prioriteLangue } from "../../lib/sousTitres";
import { ChoixSousTitre, Ligne, MenuPistes, SousTitreDistant, descriptionPiste } from "./types";

type Props = {
  menu: MenuPistes | null;
  distants: SousTitreDistant[] | null;
  choix: ChoixSousTitre;
  onChoisir: (c: ChoixSousTitre) => void;
};

export default function MenuSousTitres({ menu, distants, choix, onChoisir }: Props) {
  const integres = menu?.pistes?.sous_titres ?? [];

  // Sous-titres des addons, groupés par langue (français et anglais d'abord).
  const parLangue = new Map<string, SousTitreDistant[]>();
  for (const st of distants ?? []) parLangue.set(st.langue, [...(parLangue.get(st.langue) ?? []), st]);
  const langues = [...parLangue.keys()].sort((a, b) => prioriteLangue(a) - prioriteLangue(b) || nomLangue(a).localeCompare(nomLangue(b)));

  return (
    <>
      <Ligne actif={choix.genre === "aucun"} onClic={() => onChoisir({ genre: "aucun" })}>OFF</Ligne>

      {integres.length > 0 && <p className="menu-groupe">{t("st.integres")}</p>}
      {integres.map((p) => (
        <Ligne key={`i${p.index}`} actif={choix.genre === "integre" && choix.index === p.index} onClic={() => p.texte && onChoisir({ genre: "integre", index: p.index })}>
          {descriptionPiste(p)} {!p.texte && <em>({t("st.image")})</em>}
        </Ligne>
      ))}

      <p className="menu-groupe">OPENSUBTITLES & ADDONS</p>
      {distants === null && <p className="menu-info">{t("commun.chargement")}</p>}
      {distants?.length === 0 && <p className="menu-info">—</p>}
      {langues.map((langue) => (
        <div key={langue} className="menu-langue">
          <strong>{nomLangue(langue)}</strong>
          <div className="menu-pastilles">
            {parLangue.get(langue)!.slice(0, 8).map((st, i) => (
              <button
                key={st.url}
                className={`onglet petit ${choix.genre === "distant" && choix.url === st.url ? "actif" : ""}`}
                onClick={() => onChoisir({ genre: "distant", url: st.url, langue })}
                title={st.addon}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </div>
      ))}
      {choix.genre === "fichier" && <Ligne actif onClic={() => {}}>📄 {choix.nom}</Ligne>}
      <p className="menu-info">{t("st.astuce")}</p>
    </>
  );
}
