// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  images.worker.ts : le dessin des images du lecteur, HORS du fil
//  principal de l'interface (conseil des forums Chromium/WebCodecs).
//
//  Le Worker reçoit le canvas (OffscreenCanvas) et le port du serveur
//  local. Il boucle : il demande la dernière image (fetch sur 127.0.0.1,
//  bien plus rapide que le canal de Tauri sous Windows), la décode
//  (createImageBitmap), la dessine en WebGL. L'interface reste fluide
//  même pendant les gros calculs de React (menus, sous-titres…).
//  Une fois par seconde, il renvoie : images/s, poids moyen, et la
//  couleur moyenne de l'image (pour l'Ambilight du mode cinéma).
// =====================================================================
import { creerRendu } from "./rendu";

type Message = { genre: "demarrer"; canvas: OffscreenCanvas; port: number } | { genre: "arreter" };

let actif = false;

self.onmessage = (e: MessageEvent<Message>) => {
  if (e.data.genre === "arreter") {
    actif = false;
    return;
  }
  actif = true;
  void boucle(e.data.canvas, e.data.port);
};

async function boucle(canvas: OffscreenCanvas, port: number) {
  const dessiner = creerRendu(canvas);
  const petit = new OffscreenCanvas(8, 8).getContext("2d", { willReadFrequently: true })!;
  let derniere = 0;
  let images = 0;
  let octets = 0;
  let ambiance = "0,0,0";
  let dernierBilan = performance.now();

  while (actif) {
    try {
      // Le serveur attend jusqu'à 60 ms une nouvelle image : pas de boucle à vide.
      const reponse = await fetch(`http://127.0.0.1:${port}/image?apres=${derniere}`, { cache: "no-store" });
      if (reponse.status === 200) {
        const largeur = Number(reponse.headers.get("X-Largeur"));
        const hauteur = Number(reponse.headers.get("X-Hauteur"));
        derniere = Number(reponse.headers.get("X-Numero"));
        const jpeg = reponse.headers.get("X-Jpeg") === "1";
        const donnees = await reponse.arrayBuffer();
        octets += donnees.byteLength;
        images++;
        if (jpeg) {
          const bitmap = await createImageBitmap(new Blob([donnees], { type: "image/jpeg" }));
          if (images % 12 === 0) {
            petit.drawImage(bitmap, 0, 0, 8, 8);
            ambiance = couleurMoyenne(petit.getImageData(0, 0, 8, 8).data, 1, false);
          }
          dessiner.image(bitmap);
        } else {
          const pixels = new Uint8Array(donnees);
          if (images % 12 === 0) ambiance = couleurMoyenne(pixels, 997, true);
          dessiner.brut(largeur, hauteur, pixels);
        }
      }
    } catch {
      // Serveur pas encore prêt ou vidéo en cours d'ouverture : on réessaie un peu plus tard.
      await new Promise((r) => setTimeout(r, 100));
    }

    const maintenant = performance.now();
    if (maintenant - dernierBilan >= 1000) {
      const secondes = (maintenant - dernierBilan) / 1000;
      self.postMessage({ ips: Math.round(images / secondes), ko: images ? octets / images / 1024 : 0, ambiance });
      images = 0;
      octets = 0;
      dernierBilan = maintenant;
    }
  }
}

/** Couleur moyenne "r,g,b" d'une image (un pixel sur `pas`). */
function couleurMoyenne(data: Uint8ClampedArray | Uint8Array, pas: number, bgra: boolean) {
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < data.length; i += pas * 4) {
    r += data[i + (bgra ? 2 : 0)];
    g += data[i + 1];
    b += data[i + (bgra ? 0 : 2)];
    n++;
  }
  return n ? `${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)}` : "0,0,0";
}
