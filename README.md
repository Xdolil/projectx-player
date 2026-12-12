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

## Screenshots

### Home

![ProjectX Player home screen](docs/screenshots/01-home.png)

*Featured titles, Continue watching, and catalog rows from the add-ons you install.*

### Discover

![Discover screen](docs/screenshots/02-discover.png)

*Browse movies and series from every installed catalog, with search and filters that work across add-ons.*

### Add-ons

![Add-ons screen](docs/screenshots/03-addons.png)

*Paste any Stremio-compatible `manifest.json` URL. Installed add-ons can be removed at any time.*

### My links and IPTV

![My links screen](docs/screenshots/04-my-links.png)

*Import an M3U playlist, open a local `.m3u` file, or add a single stream. Magnet links and direct video URLs work too.*

### Settings

![Settings screen](docs/screenshots/05-settings.png)

*Language, theme, TMDB metadata, Space Guard, cache size, connection test, compressed rendering and ffmpeg.*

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
| Installer (recommended) | `ProjectX Player_<version>_x64-setup.exe` | Installs for the current user, no admin rights. Adds a Start menu shortcut. |
| Portable | `ProjectX-Player-<version>-portable.zip` | Unzip anywhere you can write. Run `ProjectX Player.exe`. Data stays in the `donnees` folder next to the executable. |

Windows 10 or 11, 64-bit. The installer downloads WebView2 if it is missing.

## Install on Windows

1. Download the installer or the portable ZIP from the latest release.
2. Installer: double-click the `.exe`. Portable: unzip the archive, then run `ProjectX Player.exe`.
3. The app opens on the Home page. The first launch may offer a connection test.
4. The installer is not code-signed yet. If SmartScreen shows "Unknown publisher", click **More info**, then **Run anyway**. The build comes from this repository, and the release includes checksums.

## Install an add-on

![Add-ons screen](docs/screenshots/03-addons.png)

1. Open **Add-ons** in the left sidebar.
2. Copy a Stremio add-on manifest URL, for example Torrentio, AIOStreams or Comet.
3. Paste the URL into the field at the top of the page.
4. Click **+ INSTALLER** (Install). The add-on's catalogs and sources appear immediately.
5. To remove an add-on, click **DÉSINSTALLER** (Uninstall) on its card.

The app already includes Internet Archive, WatchHub, Cinemeta, OpenSubtitles v3 and MediaFusion.

## Add an IPTV playlist

![My links screen](docs/screenshots/04-my-links.png)

1. Copy the M3U URL from your IPTV provider.
2. Open **My links** in the left sidebar.
3. Paste the URL into **IMPORTER UNE PLAYLIST M3U** (Import an M3U playlist). You can also paste the file contents or click **OPEN A .M3U FILE**.
4. Click **IMPORTER** (Import). Channels arrive sorted by category.

## Update notifications

ProjectX Player checks the latest GitHub release at startup and every six hours. When the release is newer than the installed version, a small card appears in the bottom-right corner:

- **Download** opens the release page, where you choose the installer or the portable ZIP.
- **Later** hides that version so it is not shown again.
- The app does not install updates silently.
- Offline or rate-limited checks fail silently.

The check reads `https://api.github.com/repos/Xdolil/projectx-player/releases/latest` and compares the release tag with the app version from `src-tauri/tauri.conf.json`.

## Build from source

Requirements: Node.js 20+, Rust stable and WebView2.

```sh
npm install
npm run tauri dev
```

Build the installer and the portable ZIP:

```sh
npm run installateur
npm run portable
```

ffmpeg is not bundled (about 200 MB). The app can install it with winget, or you can place `ffmpeg.exe` and `ffprobe.exe` next to the executable.


## Security and signing

Builds are currently unsigned, so Windows SmartScreen can show "Unknown publisher". This does not mean the file is malicious, but it does mean Windows cannot verify the publisher. The installer and portable ZIP are built by GitHub Actions from this repository. Release assets include a SHA-256 checksum where available.

Code-signing options are documented in [docs/SIGNATURE.md](docs/SIGNATURE.md).

## License

MIT © 2026 Dolil. See [LICENSE](LICENSE).

## Credits

- Icons: [Icons8](https://icons8.com)
- Metadata: [TMDB](https://www.themoviedb.org). This product uses the TMDB API but is not endorsed or certified by TMDB.
- Built with [Rust](https://www.rust-lang.org), [Tauri](https://tauri.app) and [React](https://react.dev).
