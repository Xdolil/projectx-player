// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Addons : installer / retirer des addons compatibles Stremio.
//  On colle l'adresse du manifest (…/manifest.json) d'un addon.
// =====================================================================
import Icone from "./Icone";
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { AddonInfo } from "../lib/stremio";

type Props = { onChangement: () => void };

export default function Addons({ onChangement }: Props) {
  const [addons, setAddons] = useState<AddonInfo[]>([]);
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");
  const [occupe, setOccupe] = useState(false);

  const charger = () => invoke<AddonInfo[]>("liste_addons").then(setAddons);
  useEffect(() => {
    charger();
  }, []);

  async function ajouter() {
    setOccupe(true);
    setMessage("");
    try {
      const nom = await invoke<string>("ajouter_addon", { url });
      setMessage(`✔ « ${nom} » est installé !`);
      setUrl("");
      await charger();
      onChangement();
    } catch (e) {
      setMessage("❌ " + String(e));
    }
    setOccupe(false);
  }

  async function retirer(addon: AddonInfo) {
    if (!confirm(`Désinstaller l'addon « ${addon.nom} » ?`)) return;
    await invoke("supprimer_addon", { id: addon.id });
    await charger();
    onChangement();
  }

  return (
    <>
      <form
        className="barre-recherche large"
        onSubmit={(e) => {
          e.preventDefault();
          if (url.trim()) ajouter();
        }}
      >
        <input value={url} onChange={(e) => setUrl(e.currentTarget.value)} placeholder="https://…/manifest.json" />
        <button className="bouton bouton-orange petit" type="submit" disabled={occupe || !url.trim()}>
          {occupe ? "…" : "+ INSTALLER"}
        </button>
      </form>
      {message && <p className="centre message-addon">{message}</p>}

      <div className="grille-addons">
        {addons.map((a) => (
          <article key={a.id} className="carte-addon">
            <div className="carte-addon-haut">
              {a.logo ? <img src={a.logo} alt="" /> : <span className="logo-vide"><Icone nom="addons" taille={28} /></span>}
              <div>
                <strong>{a.nom}</strong>
                <span className="version">{a.integre ? a.version : `v${a.version}`}</span>
              </div>
            </div>
            <p>{a.description || "Pas de description."}</p>
            <div className="pastilles gauche">
              {a.ressources.map((r) => <span key={r} className="pastille">{r}</span>)}
            </div>
            {a.integre ? (
              <span className="pastille integre">INTÉGRÉ</span>
            ) : (
              <button className="bouton bouton-blanc petit" onClick={() => retirer(a)}>DÉSINSTALLER</button>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
