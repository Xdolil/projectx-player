// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  PanneauDroit : à droite de la fiche (comme Stremio) — les épisodes
//  (séries), puis les sources avec leurs pairs et leur débit.
// =====================================================================
import { useMemo } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { seedersDe, verdict } from "../../lib/connexion";
import { langue, t } from "../../lib/i18n";
import { labelLangue } from "../../lib/langues";
import { lireHistorique } from "../../lib/memoire";
import { labelQualite } from "../../lib/qualite";
import type { QualiteFiltre } from "../../lib/qualite";
import type { Flux } from "../../lib/stremio";
import { codeEpisode } from "./types";
import type { DonneesFiche } from "./useFiche";

const ICONE: Record<Flux["genre"], string> = { torrent: "⚡", http: "🌐", archive: "🏛", externe: "↗" };
const ETIQUETTE: Record<Flux["genre"], string> = { torrent: "TORRENT", http: "DIRECT", archive: "GRATUIT", externe: "EXTERNE" };

/** Valeur d'un <option> du filtre qualité → QualiteFiltre. */
function choixQualite(v: string): QualiteFiltre {
  if (v === "toutes" || v === "inconnue") return v;
  return Number(v);
}

export default function PanneauDroit({ f, onLancer }: { f: DonneesFiche; onLancer: (x: Flux) => void }) {
  const vus = useMemo(() => new Set(lireHistorique().map((e) => e.cle)), []);

  return (
    <aside className="fiche-panneau">
      {f.estSerie && (
        <>
          <div className="panneau-entete">
            <select className="selecteur" value={f.saison ?? ""} onChange={(e) => { f.setSaison(Number(e.currentTarget.value)); f.setEpisode(null); }}>
              {f.saisons.map((s) => <option key={s} value={s}>{t("fiche.saison")} {s}</option>)}
            </select>
            {f.episode && <button className="lien" onClick={() => f.setEpisode(null)}>{t("fiche.episodes")}</button>}
          </div>
          {!f.episode && (
            <ul className="panneau-episodes">
              {f.meta === null && <div className="chargement"><div className="spinner" /></div>}
              {f.episodes.map((v) => (
                <li key={v.id}>
                  <button className={`ligne-episode ${vus.has(v.id) ? "vu" : ""}`} onClick={() => f.setEpisode(v)}>
                    {v.miniature ? <img src={v.miniature} alt="" loading="lazy" /> : <span className="miniature-vide">{v.episode}</span>}
                    <span className="ligne-episode-texte">
                      <strong>{v.episode}. {v.titre || `Episode ${v.episode}`}</strong>
                      {v.date && <small>{new Date(v.date).toLocaleDateString(langue())}</small>}
                    </span>
                    {vus.has(v.id) && <span className="pastille petit">{t("fiche.vu")}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {(!f.estSerie || f.episode) && (
        <>
          <h3 className="panneau-titre">{t("fiche.sources")} {f.episode && `· ${codeEpisode(f.episode)}`}</h3>
          {f.fluxTries === null ? (
            <div className="chargement"><div className="spinner" />{t("fiche.demandeAddons")}</div>
          ) : f.fluxTries.length === 0 ? (
            <p className="vide">{t("fiche.aucuneSourceTexte")}</p>
          ) : (
            <>
              {/* Filtres qualité + langue : uniquement les valeurs réellement disponibles. */}
              <div className="filtres-sources">
                {f.qualitesDisponibles.length > 0 && (
                  <div className="filtre-source">
                    <label className="filtre-source-label" htmlFor="filtre-qualite">{t("fiche.qualite")}</label>
                    <select
                      id="filtre-qualite"
                      className="selecteur"
                      value={f.qualiteFiltre === "toutes" ? "toutes" : String(f.qualiteFiltre)}
                      onChange={(e) => f.setQualiteFiltre(choixQualite(e.currentTarget.value))}
                    >
                      <option value="toutes">{t("fiche.toutesQualites")}</option>
                      {f.qualitesDisponibles.map((q) => (
                        <option key={q.cle} value={q.cle}>{labelQualite(q.hauteur)} · {q.nombre}</option>
                      ))}
                    </select>
                  </div>
                )}
                {/* La langue n'est proposée que si au moins une source l'indique. */}
                {f.languesDisponibles.some((l) => l.code !== null) && (
                  <div className="filtre-source">
                    <label className="filtre-source-label" htmlFor="filtre-langue">{t("fiche.langue")}</label>
                    <select
                      id="filtre-langue"
                      className="selecteur"
                      value={f.langueFiltre}
                      onChange={(e) => f.setLangueFiltre(e.currentTarget.value)}
                    >
                      <option value="toutes">{t("fiche.toutesLangues")}</option>
                      {f.languesDisponibles.map((l) => (
                        <option key={l.cle} value={l.cle}>{labelLangue(l.code)} · {l.nombre}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              <ul className="panneau-sources">
                {f.lent && <p className="info-lent">{t("fiche.lent")}</p>}
                {f.fluxFiltres.length === 0 && <p className="vide">{t("decouvrir.rien")}</p>}
                {f.fluxFiltres.map((x, i) => {
                  const v = verdict(x, f.minutes);
                  const seeders = seedersDe(`${x.nom} ${x.titre}`);
                  return (
                    <li key={i}>
                      <button className={`ligne-source ${seeders === 0 ? "morte" : ""}`} onClick={() => (x.genre === "externe" ? x.url && openUrl(x.url) : onLancer(x))}>
                        <span className={`pastille pastille-genre ${x.genre}`}>{ICONE[x.genre]} {ETIQUETTE[x.genre]}</span>
                        <span className="ligne-source-texte">
                          <strong>{x.nom}</strong>
                          <span>{x.titre}</span>
                          <span className="ligne-source-infos">
                            {seeders !== null && (
                              <em className={`verdict ${seeders === 0 ? "lourd" : seeders >= 10 ? "ok" : ""}`}>
                                👤 {seeders} {t("fiche.seeders")} {seeders === 0 ? `· ${t("fiche.morte")}` : ""}
                              </em>
                            )}
                            {f.lent && v.texte && x.genre !== "externe" && (
                              <em className={`verdict ${v.fluide === true ? "ok" : v.fluide === false ? "lourd" : ""}`}>{v.texte}</em>
                            )}
                          </span>
                        </span>
                        <span className="ligne-source-action">{x.genre === "externe" ? "↗" : "▶"}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </>
      )}
    </aside>
  );
}
