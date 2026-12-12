// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  LecteurEnCours : le lecteur plein écran, branché sur la vidéo en cours
//  (historique, sous-titres, épisode suivant, panneau de droite).
// =====================================================================
import LecteurVideo from "../lecteur/LecteurVideo";
import { enregistrerProgression } from "../lib/memoire";
import type { EnLecture } from "./types";
import type { Lecture } from "./useLecture";
import type { useSeries } from "./useSeries";

type Props = { l: EnLecture; lecture: Lecture; series: ReturnType<typeof useSeries> };

export default function LecteurEnCours({ l, lecture, series }: Props) {
  return (
    <div className="page-lecteur">
      <LecteurVideo
        key={l.source}
        source={l.source}
        titre={l.titre}
        sousTitre={l.sousTitre}
        mode={l.mode}
        positionDepart={l.positionDepart}
        idSousTitres={l.meta && l.relance.genre === "flux" ? { sorte: l.meta.type, id: l.cle } : undefined}
        sousTitresDeposes={lecture.sousTitresDeposes}
        suivant={series.suivant(l)}
        panneau={series.panneau(l)}
        serieId={l.meta?.type === "series" ? l.meta.id : undefined}
        onProgression={(position, duree) =>
          enregistrerProgression({
            cle: l.cle,
            titre: l.titre,
            sousTitre: l.sousTitre,
            affiche: l.affiche,
            fond: l.fond,
            meta: l.meta,
            relance: l.relance,
            position,
            duree,
            maj: Date.now(),
          })
        }
        onFermer={lecture.fermer}
      />
    </div>
  );
}
