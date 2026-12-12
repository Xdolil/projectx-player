// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  BlocsTmdb : casting, "où regarder légalement" et recommandations.
// =====================================================================
import { openUrl } from "@tauri-apps/plugin-opener";
import { t } from "../../lib/i18n";
import type { FicheTmdb, Reco } from "./types";

export function Casting({ tmdb }: { tmdb: FicheTmdb }) {
  if (!tmdb.casting.length) return null;
  return (
    <section className="fiche-bloc">
      <h3>{t("fiche.casting")}</h3>
      <div className="casting">
        {tmdb.casting.map((p) => (
          <div key={p.nom + p.role} className="acteur">
            {p.photo ? <img src={p.photo} alt="" loading="lazy" /> : <span className="acteur-vide">{p.nom[0]}</span>}
            <strong>{p.nom}</strong>
            {p.role && <small>{p.role}</small>}
          </div>
        ))}
      </div>
    </section>
  );
}

export function OuRegarder({ tmdb }: { tmdb: FicheTmdb }) {
  const ou = tmdb.ou_regarder;
  const groupes = [
    ["abonnement", ou.abonnement],
    ["gratuitTv", ou.gratuit],
    ["location", ou.location],
    ["achat", ou.achat],
  ] as const;
  if (groupes.every(([, liste]) => liste.length === 0)) return null;
  return (
    <section className="fiche-bloc">
      <h3>{t("fiche.ouRegarder")}</h3>
      <div className="fournisseurs">
        {groupes.map(
          ([cle, liste]) =>
            liste.length > 0 && (
              <div key={cle} className="groupe-fournisseurs">
                <small>{t(`fiche.${cle}` as "fiche.abonnement")}</small>
                <div>
                  {liste.slice(0, 8).map((f) => (
                    <button key={f.nom} className="fournisseur" title={f.nom} onClick={() => ou.lien && openUrl(ou.lien)}>
                      {f.logo ? <img src={f.logo} alt={f.nom} /> : f.nom}
                    </button>
                  ))}
                </div>
              </div>
            ),
        )}
      </div>
    </section>
  );
}

export function Recommandations({ tmdb, onOuvrir }: { tmdb: FicheTmdb; onOuvrir: (r: Reco) => void }) {
  if (!tmdb.recommandations.length) return null;
  return (
    <section className="fiche-bloc">
      <h3>{t("fiche.recos")}</h3>
      <div className="recos">
        {tmdb.recommandations.map((r) => (
          <button key={r.tmdb_id} className="reco" onClick={() => onOuvrir(r)} title={r.titre}>
            {r.affiche ? <img src={r.affiche} alt="" loading="lazy" /> : <span>{r.titre}</span>}
            <strong>{r.titre}</strong>
            <small>{r.annee}{r.note ? ` · ★ ${r.note.toFixed(1)}` : ""}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
