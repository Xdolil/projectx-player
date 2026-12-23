<div align="center">
  <img src="public/logo.png" alt="ProjectX Player" width="96" />
  <h1>ProjectX Player</h1>
  <p><strong>A fast, free Windows player for streaming torrents, IPTV playlists and Stremio-compatible add-ons.</strong></p>
  <p>
    <a href="https://github.com/Xdolil/projectx-player/releases/latest"><img src="https://img.shields.io/github/v/release/Xdolil/projectx-player?style=flat-square" alt="Latest release" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/github/license/Xdolil/projectx-player?style=flat-square" alt="MIT license" /></a>
    <img src="https://img.shields.io/badge/Windows-10%20%7C%2011-0078D6?style=flat-square" alt="Windows 10 and 11" />
  </p>
</div>

ProjectX Player is a Windows desktop app built with Rust, Tauri and React. It starts a movie while the torrent is still downloading, plays IPTV and M3U playlists, and uses Stremio-compatible add-ons for catalogs, metadata, subtitles and sources.

It is free, open source under the MIT license, with no account, no ads and no bundled content.

## Screenshot

![ProjectX Player home screen](docs/screenshots/home.png)

*The Home screen in the cinema theme. Posters here are public-domain films from Internet Archive.*

**New here? Read the [user guide](docs/GUIDE.md):** install, add-ons, IPTV, player shortcuts, subtitles, settings and troubleshooting.

## Features

- **Torrent streaming.** Playback starts before the download finishes, so there is no wait for the end of the file.
- **IPTV and M3U.** Paste a playlist URL or open a local file. Channels are grouped by category and ready to zap.
- **Stremio-compatible add-ons.** Install catalogs, metadata and source providers by pasting their manifest URL.
- **TMDB metadata.** Translated overviews, cast, trailers and legal watch providers.
- **Subtitles your way.** Size, color, background, font and delay, with OpenSubtitles support.
- **Smooth 4K.** GPU decoding and frames prepared in parallel.
- **Space Guard.** The cache shrinks automatically so 10 GB always stay free on your disk.
- **Light and cinema themes.** A comic-book look by day and a dark movie-theater look at night.
- **Four languages.** English, French, Spanish and Arabic (right to left).
- **Portable mode.** Unzip it anywhere and keep your data next to the executable.

## Download

[**Get the latest release**](https://github.com/Xdolil/projectx-player/releases/latest)

| Format | File | Notes |
| --- | --- | --- |
| Installer (recommended) | `ProjectX.Player_<version>_x64-setup.exe` | Installs for the current user, no admin rights. Adds a Start menu shortcut. |
| Portable | `ProjectX-Player-<version>-portable.zip` | Unzip anywhere you can write. Run `ProjectX Player.exe`. Data stays in the `donnees` folder next to the executable. |

Windows 10 or 11, 64-bit. The installer downloads WebView2 if it is missing.

Read the [Code signing policy](docs/CODE_SIGNING_POLICY.md) for team roles, signed files and the privacy policy. ProjectX Player is applying to SignPath Foundation; once approved, releases are signed by SignPath.io with a certificate from SignPath Foundation, and Windows shows **SignPath Foundation** as the publisher.

## Install on Windows

1. Download the installer or the portable ZIP from the latest release.
2. Installer: double-click the `.exe`. Portable: unzip the archive, then run `ProjectX Player.exe`.
3. The app opens on the Home page. The first launch offers a connection test.
4. SmartScreen: signed releases show **SignPath Foundation** as the publisher. Releases published before SignPath Foundation approval are unsigned; if Windows shows "Unknown publisher", click **More info**, then **Run anyway**. The build comes from this repository, and every release includes a `.sha256` checksum for the installer and for the portable ZIP.

## Update notifications

ProjectX Player checks the latest GitHub release at startup and every six hours. When the release is newer than the installed version, a small card appears in the bottom-right corner:

- **Download** opens the release page, where you choose the installer or the portable ZIP.
- **Later** hides that version so it is not shown again.
- The app does not install updates silently.
- Offline or rate-limited checks fail silently.

The check reads `https://api.github.com/repos/Xdolil/projectx-player/releases/latest` and compares the release tag with the installed app version (set from `src-tauri/tauri.conf.json` at build time).

## Build from source

Requirements: Node.js 20.19+ or 22.12+, Rust stable, WebView2 and [NASM](https://www.nasm.us) (for the AV1 decoder). Put NASM in your `PATH`, or set the `NASM` environment variable to `nasm.exe`.

```sh
npm install
npm run tauri dev
```

TMDB metadata uses an API key that is not committed to this repository. To include it in your own build, set `PROJECTX_TMDB_CLE` to your TMDB API key or write the key to `src-tauri/secrets/tmdb.cle` (ignored by Git). Without a key, the app still builds and add-ons and IPTV work, but TMDB metadata is unavailable. The release workflow reads the key from the `PROJECTX_TMDB_CLE` repository secret.

Build the installer and the portable ZIP:

```sh
npm run installateur
npm run portable
```

ffmpeg is not bundled (about 200 MB). The app can install it with winget, or you can place `ffmpeg.exe` and `ffprobe.exe` next to the executable.

## Security and signing

ProjectX Player is applying to the [SignPath Foundation](https://signpath.org) open-source code signing program. The release workflow already supports SignPath: once the project is approved and the signing credentials are configured, the application executable and the installer are signed by SignPath.io with a certificate from SignPath Foundation, and Windows shows **SignPath Foundation** as the publisher. Every signed release is built from this repository by GitHub Actions on GitHub-hosted runners and manually approved before publication. Until the first signed release is available, Windows SmartScreen can show "Unknown publisher". This does not mean the file is malicious, but it means Windows cannot verify the publisher yet. Every release includes SHA-256 checksums for the installer and the portable ZIP.

Read the [Code signing policy](docs/CODE_SIGNING_POLICY.md) for team roles, signed files, privacy and the third-party services the app uses. Signing setup and alternative signing options are documented in [docs/SIGNATURE.md](docs/SIGNATURE.md).

## License

MIT © 2026 Dolil. See [LICENSE](LICENSE).

## Credits

- Icons: [Icons8](https://icons8.com)
- Metadata: [TMDB](https://www.themoviedb.org). This product uses the TMDB API but is not endorsed or certified by TMDB.
- Built with [Rust](https://www.rust-lang.org), [Tauri](https://tauri.app) and [React](https://react.dev).
