// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  MenuAudio / MenuQualite : piste audio, langue HLS, qualité.
// =====================================================================
import { t } from "../../lib/i18n";
import { Ligne, MenuPistes, descriptionPiste } from "./types";

type PropsAudio = { menu: MenuPistes | null; occupe: boolean; onAudio: (i: number) => void; onLangueHls: (i: number) => void };

export function MenuAudio({ menu, occupe, onAudio, onLangueHls }: PropsAudio) {
  const audios = menu?.pistes?.audios ?? [];
  return (
    <>
      {menu === null && <p className="menu-info">{t("commun.chargement")}</p>}
      {menu?.langues_hls.map((l, i) => (
        <Ligne key={l} actif={false} onClic={() => onLangueHls(i)}>{l}</Ligne>
      ))}
      {audios.map((p) => (
        <Ligne key={p.index} actif={(menu?.audio ?? 0) === p.index} onClic={() => !occupe && onAudio(p.index)}>
          {descriptionPiste(p)}
        </Ligne>
      ))}
      {menu && !audios.length && !menu.langues_hls.length && <p className="menu-info">1 piste audio.</p>}
      {audios.length > 1 && <p className="menu-info">{t("audio.aide")}</p>}
    </>
  );
}

type PropsQualite = { menu: MenuPistes | null; occupe: boolean; onQualite: (h: number | null) => void; onVariante: (i: number | null) => void };

export function MenuQualite({ menu, occupe, onQualite, onVariante }: PropsQualite) {
  const pistes = menu?.pistes;
  const origine = pistes?.hauteur ?? null;
  const qualites = [2160, 1080, 720, 480, 360].filter((h) => !origine || h < origine);

  // Flux HLS : les qualités du serveur.
  if (menu && menu.variantes.length > 0) {
    return (
      <>
        <Ligne actif={false} onClic={() => onVariante(null)}>⚡ Auto</Ligne>
        {[...menu.variantes].sort((a, b) => (b.hauteur ?? 0) - (a.hauteur ?? 0)).map((v) => (
          <Ligne key={v.index} actif={menu.variante_courante === v.index} onClic={() => onVariante(v.index)}>
            {v.hauteur ? `${v.hauteur}p` : `#${v.index + 1}`} · {(v.debit_kbps / 1000).toFixed(1)} Mb/s
          </Ligne>
        ))}
      </>
    );
  }
  // Fichier : l'original, ou une version recompressée par ffmpeg.
  return (
    <>
      <Ligne actif={!menu?.hauteur} onClic={() => !occupe && onQualite(null)}>
        {t("qualite.originale")} {origine ? `(${origine}p)` : ""} {pistes?.debit_kbps ? `· ${(pistes.debit_kbps / 8000).toFixed(1)} Mo/s` : ""}
      </Ligne>
      {qualites.map((h) => (
        <Ligne key={h} actif={menu?.hauteur === h} onClic={() => !occupe && onQualite(h)}>{h}p · ffmpeg</Ligne>
      ))}
      <p className="menu-info">{t("qualite.aide")}</p>
    </>
  );
}
