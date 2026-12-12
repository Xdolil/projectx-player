// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Cartes "vidéo" : affichage compressé et transcodage ffmpeg.
// =====================================================================
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { ReglagesVideo, appliquerReglages, chargerReglages } from "../../lib/reglages";
import Choix from "./Choix";

export function CartesVideo() {
  const [r, setR] = useState<ReglagesVideo>(chargerReglages);
  const [ffmpeg, setFfmpeg] = useState<boolean | null>(null);
  useEffect(() => {
    invoke<boolean>("ffmpeg_present").then(setFfmpeg);
  }, []);
  // ffmpeg absent : winget l'installe dans une fenêtre, et on revérifie toutes les 5 s.
  const installerFfmpeg = () => {
    invoke("installer_ffmpeg").catch(() => {});
    const minuteur = setInterval(() => invoke<boolean>("ffmpeg_present").then((ok) => ok && (setFfmpeg(true), clearInterval(minuteur))), 5000);
  };

  const changer = (modif: Partial<ReglagesVideo>) => {
    const nouveau = { ...r, ...modif };
    setR(nouveau);
    appliquerReglages(nouveau);
  };

  return (
    <>
      <article className="carte-reglage">
        <h3>🖼 AFFICHAGE COMPRESSÉ</h3>
        <p>
          Les images sont envoyées à l'interface en JPEG (environ 20 fois moins de données), compressées par deux fils en
          parallèle et dessinées dans un Worker : l'affichage reste fluide, même en 4K.
        </p>
        <Choix valeur={r.compression ? "oui" : "non"} options={[["oui", "ACTIVÉ"], ["non", "BRUT"]]} onChoix={(v) => changer({ compression: v === "oui" })} />
        {r.compression && (
          <label className="curseur">
            Qualité JPEG : <strong>{r.qualite_jpeg}</strong>
            <input type="range" min={40} max={95} value={r.qualite_jpeg} onChange={(e) => changer({ qualite_jpeg: Number(e.currentTarget.value) })} />
          </label>
        )}
        <p className="sous-titre-reglage">Qualité d'affichage maximale</p>
        <Choix
          valeur={r.hauteur_max}
          options={[[0, "AUTO (≤ 1440P)"], [2160, "4K NATIVE"], [1080, "1080P"], [720, "720P"]]}
          onChoix={(v) => changer({ hauteur_max: v })}
        />
      </article>

      <article className="carte-reglage">
        <h3>🎛 TRANSCODAGE FFMPEG</h3>
        <p>
          Comme le serveur de Stremio : ffmpeg recompresse la vidéo en direct en H.264 léger. Utile pour les formats que le
          lecteur ne sait pas lire, ou les vidéos trop lourdes pour ton PC.
        </p>
        <p className={ffmpeg === false ? "erreur-texte" : "ok-texte"}>
          {ffmpeg === null ? "Recherche de ffmpeg…" : ffmpeg ? "✔ ffmpeg est installé" : "✖ ffmpeg introuvable (installe-le pour activer le transcodage)"}
        </p>
        {ffmpeg === false && <button className="bouton bouton-orange petit" onClick={installerFfmpeg}>📥 INSTALLER FFMPEG (WINGET, ~100 MO)</button>}
        <Choix valeur={r.transcodage} options={[["auto", "AUTO"], ["toujours", "TOUJOURS"], ["jamais", "JAMAIS"]]} onChoix={(v) => changer({ transcodage: v })} />
        <p className="aide">AUTO = seulement si la vidéo est illisible autrement. JAMAIS = jamais recompresser (la copie sans perte reste utilisée pour l'IPTV et le DASH).</p>
        <p className="sous-titre-reglage">Hauteur de la vidéo recompressée</p>
        <Choix
          valeur={r.hauteur_transcodage}
          options={[[1080, "1080P"], [720, "720P"], [480, "480P"]]}
          onChoix={(v) => changer({ hauteur_transcodage: v })}
        />
      </article>
    </>
  );
}
