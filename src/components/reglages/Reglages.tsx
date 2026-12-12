// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Reglages : la page des réglages (une carte par sujet, chacune dans
//  son fichier). La logique est dans lib/reglages.ts.
// =====================================================================
import { CarteLangueTheme, CarteTmdb } from "./CartesGenerales";
import { CarteCache, CarteConnexion } from "./CartesReseau";
import { CarteStockage } from "./CarteStockage";
import { CartesVideo } from "./CartesVideo";
import { openUrl } from "@tauri-apps/plugin-opener";

export default function Reglages({ onTesterConnexion }: { onTesterConnexion: () => void }) {
  return (
    <div className="grille-reglages">
      <CarteLangueTheme />
      <CarteTmdb />
      <CarteStockage />
      <CarteCache />
      <CarteConnexion onTester={onTesterConnexion} />
      <CartesVideo />
      {/* Licence gratuite d'Icons8 : un lien vers leur site est obligatoire. */}
      <p className="aide credits">
        Icônes : <button className="lien" onClick={() => openUrl("https://icons8.com")}>Icons8</button>
        <br />© 2026 Dolil — ProjectX Player · MIT
      </p>
    </div>
  );
}
