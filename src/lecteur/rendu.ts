// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  rendu.ts : le petit moteur WebGL qui dessine les images du lecteur
//  (utilisé dans le Worker images.worker.ts).
//  (la carte graphique fait le travail : très peu de calcul pour le PC)
// =====================================================================
// --- Petit moteur WebGL : une texture plein cadre ---------------------
// Deux formats d'image arrivent de Rust :
//  - pixels bruts BGRA : WebGL les lit comme du RGBA, donc le shader remet
//    les couleurs dans l'ordre avec `.bgra` (uniform `bgra` = 1) ;
//  - JPEG (compression) : le navigateur le décode en RGBA normal.
const VERTEX = `
attribute vec2 p;
varying vec2 uv;
void main() {
  uv = vec2((p.x + 1.0) / 2.0, (1.0 - p.y) / 2.0);
  gl_Position = vec4(p, 0.0, 1.0);
}`;
const FRAGMENT = `
precision mediump float;
varying vec2 uv;
uniform sampler2D image;
uniform float bgra;
void main() {
  vec4 c = texture2D(image, uv);
  gl_FragColor = mix(c, c.bgra, bgra);
}`;

export function creerRendu(canvas: HTMLCanvasElement | OffscreenCanvas) {
  // Marche aussi dans un Worker (OffscreenCanvas).
  const gl = (canvas as OffscreenCanvas).getContext("webgl", { alpha: false, antialias: false }) as WebGLRenderingContext | null;
  if (!gl) throw new Error("WebGL indisponible");

  const compiler = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const programme = gl.createProgram()!;
  gl.attachShader(programme, compiler(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(programme, compiler(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(programme);
  gl.useProgram(programme);

  // Deux triangles qui couvrent tout le canvas.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(programme, "p");
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const uBgra = gl.getUniformLocation(programme, "bgra");
  const preparer = (largeur: number, hauteur: number, estBgra: boolean) => {
    if (canvas.width !== largeur || canvas.height !== hauteur) {
      canvas.width = largeur;
      canvas.height = hauteur;
    }
    gl.viewport(0, 0, largeur, hauteur);
    gl.uniform1f(uBgra, estBgra ? 1 : 0);
  };

  return {
    /** Pixels bruts BGRA. */
    brut(largeur: number, hauteur: number, pixels: Uint8Array) {
      preparer(largeur, hauteur, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, largeur, hauteur, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    /** Image déjà décodée par le navigateur (JPEG). */
    image(bitmap: ImageBitmap) {
      preparer(bitmap.width, bitmap.height, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      bitmap.close();
    },
  };
}
