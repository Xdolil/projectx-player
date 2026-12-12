// © 2026 Dolil — ProjectX Player (MIT)
// Les anciennes données (VortexPlayer) sont recopiées sous le nouveau nom AVANT tout le reste.
import "./lib/stockage";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
