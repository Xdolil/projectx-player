# ProjectX Player — User guide

This guide walks you through everything the app can do, from the first launch to the player shortcuts.
For a short overview, see the [README](../README.md).

![ProjectX Player home screen](screenshots/home.png)

## Contents

1. [Install](#1-install)
2. [First launch](#2-first-launch)
3. [Find and play a movie or a show](#3-find-and-play-a-movie-or-a-show)
4. [Torrents and magnet links](#4-torrents-and-magnet-links)
5. [Add-ons](#5-add-ons)
6. [IPTV and your own links](#6-iptv-and-your-own-links)
7. [The player](#7-the-player)
8. [Library and My list](#8-library-and-my-list)
9. [Settings and disk space](#9-settings-and-disk-space)
10. [Troubleshooting](#10-troubleshooting)
11. [Uninstall](#11-uninstall)

## 1. Install

Download the latest release from the [Releases page](https://github.com/Xdolil/projectx-player/releases/latest).

- **Installer (recommended):** run `ProjectX.Player_<version>_x64-setup.exe`. It installs for your Windows account only, so no administrator rights are needed, and adds a Start menu shortcut.
- **Portable:** unzip `ProjectX-Player-<version>-portable.zip` anywhere you can write (a USB stick works), then run `ProjectX Player.exe`. Your data stays in the `donnees` folder next to it.

Requirements: Windows 10 or 11, 64-bit. WebView2 is already part of Windows; the installer downloads it if it is missing. Each release includes a `.sha256` file for the installer and for the portable ZIP so you can verify your download. In PowerShell, compare `Get-FileHash .\file -Algorithm SHA256` with the hash in the matching `.sha256` file.

> **"Windows protected your PC"?** Unsigned releases (published before the project is approved by SignPath Foundation) do not have a publisher that SmartScreen recognizes. Click **More info**, then **Run anyway**. Signed releases show **SignPath Foundation** as the publisher. Every release is built by GitHub Actions from this repository.
> See the [Code signing policy](CODE_SIGNING_POLICY.md) for roles, signed files and privacy.

> **Updates.** At startup and every six hours, the app checks the latest GitHub release. When a newer version exists, a card appears in the bottom-right corner: **Download** opens the release page, **Later** hides that version, and updates are never installed silently.

## 2. First launch

1. A **connection test** opens on the first launch. It measures your download speed and tells you which qualities (SD, 720p, 1080p, 4K) will play smoothly. You can run it again later from **Settings**.
2. The app starts in **English**. Change the language (English, French, Spanish, Arabic) and the theme (light or cinema) in **Settings**.
3. The sidebar on the left holds every page: **Home**, **Discover**, **Library**, **My links**, **Add-ons** and **Settings**.

## 3. Find and play a movie or a show

- **Home** shows a featured banner, *Continue watching* and catalog rows from your add-ons. **Surprise me** opens a random title.
- **Discover** lets you browse every catalog by type and genre.
- **Search**: type a title in the bar at the top and press Enter.

Click a poster to open its page: summary, cast, trailers and where to watch it legally (from TMDB), then the **sources** on the right.

1. For a show, pick a season and an episode first.
2. Use the **Quality** menu above the sources to keep only one resolution (4K, 1080p, 720p…). Only the qualities that really exist for that title are listed.
3. Each source shows its peers (👤) and, on a slow connection, whether it will play smoothly.
4. Click a source, or **Watch** to start the best one. If a source is dead, the next ones are tried automatically.

## 4. Torrents and magnet links

You can play any torrent you have the right to watch:

- paste a **magnet link** or an **info hash** in the search bar and press Enter;
- click the **folder icon** in the search bar to open a `.torrent` file;
- or **drag and drop** a `.torrent` file onto the window.

The movie starts after a few seconds of buffering, while the rest downloads in the background. When you close the player, the torrent pauses.

## 5. Add-ons

ProjectX Player works with **Stremio-compatible add-ons**. Out of the box it installs Cinemeta (catalogs), WatchHub (where to watch legally), OpenSubtitles (subtitles) and a built-in Internet Archive add-on (free public-domain films).

To add one:

1. Open **Add-ons** in the sidebar.
2. Paste the add-on's `manifest.json` URL into the field at the top, then confirm.
3. Its catalogs and sources appear right away. To remove it, click **DÉSINSTALLER** (Uninstall) on its card.

> ProjectX Player provides no content. You choose the add-ons and sources you use, and you are responsible for respecting copyright in your country.

## 6. IPTV and your own links

Open **My links** in the sidebar.

- **Import a playlist:** paste an M3U URL (or the playlist text) into **IMPORTER UNE PLAYLIST M3U** (Import an M3U playlist), then click **IMPORTER** (Import). Channels are grouped by category, with search and a list or grid view.
- **Open a file:** click **📂 OPEN A .M3U FILE**, or drag a `.m3u` / `.m3u8` file onto the window.
- **Add a single link** in **AJOUTER UN LIEN** (Add a link): a video URL, an HLS `.m3u8`, a DASH `.mpd`, or a magnet link. **▶ ESSAYER** (Try) plays it without saving it.

If a channel needs special headers, add them after a `|`, like Kodi and VLC: `https://example.com/live.m3u8|User-Agent=VLC&Referer=https://example.com`.

Inside the player, press **P** to show the playlist and **Page Up / Page Down** to zap between channels.

## 7. The player

Move the mouse to show the controls. The top bar shows the source and, for torrents, the speed and number of peers.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| Space / K | Play / pause |
| ← / → | −10 s / +10 s (with Shift: 1 minute) |
| J / L | −30 s / +30 s |
| ↑ / ↓ (or mouse wheel) | Volume |
| M | Mute |
| S | Subtitles on / off |
| G / H | Subtitles −0.1 s / +0.1 s |
| N | Next episode |
| I | Skip intro |
| P | Episodes / playlist panel |
| Page Up / Page Down | Previous / next channel |
| F | Full screen |
| Esc | Back |
| ? | Show the shortcuts |

### Subtitles, audio and quality

Click the **subtitles** or **settings** button to open the menu:

- **Subtitles:** embedded tracks, OpenSubtitles results, or drag a `.srt` / `.vtt` file onto the window while a video plays.
- **Style:** size, color, outline, background, position and font, plus a delay you can set to the tenth of a second.
- **Audio:** switch the audio language without losing your position.
- **Quality:** lower the resolution to lighten the load on your PC.

### It helps you when the connection is weak

- A banner warns you **before** the video stalls, for example *"Slow connection: 0.6 MB/s received, this movie needs 1.5 MB/s"*, and offers to pause so the download gets ahead.
- If the stream stops answering, the player **reopens it at the same second** on its own, up to 5 times.

Other tools: a **sleep timer** (from 5 minutes to the end of the episode), **skip intro**, a **next episode** countdown, and an "ambilight" glow around the picture.

## 8. Library and My list

The **Library** page gathers:

- **Continue watching**, to resume where you stopped;
- **My list (automatic)**: on a movie's page, click **MY LIST**. The app finds a source in your add-ons and downloads it slowly in the background, one movie at a time. It pauses while you watch something else. You can cap its speed (1 to 10 MB/s). When a movie is ready, click its poster to play it;
- your **favorites**;
- your **torrents**: click 📌 to keep a movie on disk, or the trash icon to delete it.

## 9. Settings and disk space

- **Language and theme.**
- **TMDB:** an official key is built into the app. You can use your own key instead if you prefer.
- **Space Guard:** the app always keeps **10 GB free** on your disk. When space runs low, the streaming cache shrinks by itself, and *My list* waits before starting a movie that would not fit. A bar shows what uses the disk.
- **Cache:** choose its maximum size (none, 2, 5 or 10 GB) or empty it with one click.
- **Connection:** run the connection test again, or turn on the slow-connection mode (a bigger buffer before playback).
- **Video:** compressed rendering, maximum display quality, and **transcoding with ffmpeg**:
  - *Auto* uses ffmpeg only when a video cannot be played otherwise;
  - *Never* forbids re-encoding, but lossless copying is still used for IPTV and DASH streams.

ffmpeg is optional and not bundled (it is about 200 MB). If it is missing, click **📥 INSTALLER FFMPEG** (Install ffmpeg) in the Video settings: a window opens and installs it with winget, Microsoft's package manager. You can also place `ffmpeg.exe` and `ffprobe.exe` next to the app.

## 10. Troubleshooting

| Problem | What to do |
| --- | --- |
| SmartScreen blocks the installer | Click **More info**, then **Run anyway** (see [Install](#1-install)). |
| "Lecture impossible sans ffmpeg" (cannot play without ffmpeg) | Install ffmpeg from **Settings → Video**. |
| A movie stays on *Loading…* | The source is too slow or has no peers: go back and pick another source with more peers. |
| The video stalls | Read the slow-connection banner, choose a lower quality, or pause for a minute. |
| An IPTV channel does not open | Check the URL in a browser, and add `|User-Agent=…` if your provider requires it. |
| Something looks broken | Empty the cache in **Settings → Cache**, then restart the app. |

## 11. Uninstall

- **Installer version:** Windows **Settings → Apps → ProjectX Player → Uninstall**. A checkbox also deletes your data and the cache.
- **Portable version:** delete its folder.
