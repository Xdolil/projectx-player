// © 2026 Dolil — ProjectX Player (MIT)
// Assemble la version portable : dossier + .zip + empreinte SHA-256.
// `npm run portable` compile puis assemble ; `node scripts/portable.mjs` assemble seulement.
import { execFileSync, execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const { version } = JSON.parse(readFileSync(join(racine, "package.json"), "utf8"));
const release = join(racine, "src-tauri", "target", "release");

// `mainBinaryName` de tauri.conf.json, avec l'ancien nom en secours.
// PROJECTX_PORTABLE_EXE permet d'empaqueter un .exe déjà signé (SignPath).
const exeFourni = process.env.PROJECTX_PORTABLE_EXE;
const exe = exeFourni
  ? resolve(racine, exeFourni)
  : ["ProjectX Player.exe", "projectx-player.exe"]
      .map((nom) => join(release, nom))
      .find(existsSync);
if (!exe || !existsSync(exe)) {
  console.error("Aucun .exe compilé. Lance d'abord : npm run tauri build -- --no-bundle");
  process.exit(1);
}

const sortie = join(racine, "dist-portable");
const nom = `ProjectX-Player-${version}-portable`;
const dossier = join(sortie, nom);
rmSync(dossier, { recursive: true, force: true });
mkdirSync(dossier, { recursive: true });

copyFileSync(exe, join(dossier, "ProjectX Player.exe"));
copyFileSync(join(racine, "LICENSE"), join(dossier, "LICENSE.txt"));

// ffmpeg/ffprobe facultatifs : récupérés s'ils sont déjà à côté du .exe compilé.
for (const outil of ["ffmpeg.exe", "ffprobe.exe"]) {
  const source = join(release, outil);
  if (existsSync(source)) copyFileSync(source, join(dossier, outil));
}

// La seule présence de ce fichier active le mode portable (voir src-tauri/src/portable.rs).
writeFileSync(
  join(dossier, "portable.txt"),
  "Ce fichier active le mode portable : les données de ProjectX Player (cache, bibliothèque, " +
    "réglages) restent dans le dossier « donnees » à côté de l'exécutable.\n" +
    "Supprimez ce fichier pour revenir aux dossiers Windows habituels.\n",
  "utf8",
);

writeFileSync(
  join(dossier, "LISEZ-MOI.txt"),
  `ProjectX Player ${version} — version portable (Windows 10/11, 64 bits)

1. Décompressez ce dossier dans un endroit où vous pouvez écrire
   (clé USB, Bureau, dossier personnel…), jamais dans C:\\Program Files.
2. Lancez « ProjectX Player.exe ».
3. Vos données restent dans le dossier « donnees » créé à côté de l'exécutable.
4. ffmpeg et ffprobe sont facultatifs : déposez-les à côté de l'exécutable
   pour activer le transcodage des vidéos difficiles.

Licence MIT — © 2026 Dolil. Voir LICENSE.txt.
`,
  "utf8",
);

// Tauri signe l'installateur mais restaure le .exe de target/release non signé.
// Pour un portable signé : PROJECTX_SIGN_CMD='signtool sign ... "%1"' npm run portable
const cmdSignature = process.env.PROJECTX_SIGN_CMD;
if (cmdSignature) {
  console.log("Signature du .exe portable…");
  execSync(cmdSignature.replaceAll("%1", `"${join(dossier, "ProjectX Player.exe")}"`), {
    stdio: "inherit",
  });
} else if (!exeFourni) {
  console.warn("PROJECTX_SIGN_CMD absent : le .exe portable restera non signé.");
}

const zip = join(sortie, `${nom}.zip`);
rmSync(zip, { force: true });
// bsdtar (fourni avec Windows 10/11) crée un .zip grâce à -a.
execFileSync("tar", ["-a", "-cf", zip, "-C", sortie, nom], { stdio: "inherit" });

const empreinte = createHash("sha256").update(readFileSync(zip)).digest("hex");
writeFileSync(`${zip}.sha256`, `${empreinte}  ${basename(zip)}\n`, "utf8");

console.log(`\nVersion portable prête : ${zip}`);
console.log(`SHA-256 : ${empreinte}`);
