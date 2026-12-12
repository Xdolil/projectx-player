# ProjectX Player

Lecteur multimédia Windows : torrents en streaming, chaînes IPTV (M3U) et sources des
addons compatibles Stremio. Cache modéré et Garde-place qui laisse toujours 10 Go libres.

Projet open source sous licence MIT, créé par **Dolil**.

## Télécharger

Deux formats, construits depuis les mêmes sources :

- **Installateur** : `ProjectX Player_<version>_x64-setup.exe`
  Installation pour l'utilisateur courant, sans droits administrateur.
- **Portable** : `ProjectX-Player-<version>-portable.zip`
  À décompresser où vous pouvez écrire (clé USB, Bureau…). Lancez `ProjectX Player.exe` :
  les données restent dans `donnees/` à côté de l'exécutable.

Windows 10/11 64 bits. WebView2 est déjà présent sur ces versions ; l'installateur le
télécharge s'il manque.

### « Éditeur inconnu » / antivirus

Sans certificat configuré, Windows affiche « Éditeur inconnu » et SmartScreen peut
demander confirmation : ce n'est pas un virus. La signature et les précautions contre
les faux positifs sont détaillées dans [docs/SIGNATURE.md](docs/SIGNATURE.md).

## Développer

Prérequis : Node 20+, Rust stable, WebView2.

```sh
npm install
npm run tauri dev
```

## Compiler

```sh
npm run installateur   # installateur NSIS dans src-tauri/target/release/bundle/nsis/
npm run portable       # .zip + SHA-256 dans dist-portable/
```

ffmpeg n'est pas embarqué (environ 200 Mo) : l'app propose de l'installer avec winget,
ou vous pouvez déposer `ffmpeg.exe` / `ffprobe.exe` à côté du binaire.

## Signature et publication

Voir [docs/SIGNATURE.md](docs/SIGNATURE.md) : options gratuites (SignPath Foundation)
et payantes (Azure Artifact Signing, certificat OV/EV), configuration Tauri et réduction
des faux positifs. Le workflow [.github/workflows/compiler.yml](.github/workflows/compiler.yml)
compile l'installateur et le portable à chaque release.

## Licence

MIT — © 2026 Dolil. Voir [LICENSE](LICENSE).
