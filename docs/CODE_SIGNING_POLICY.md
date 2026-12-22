# Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

ProjectX Player is a free, open-source Windows application released under the [MIT license](../LICENSE). Release binaries are built from the source code in this repository by the public [Compiler workflow](../.github/workflows/compiler.yml) on GitHub-hosted runners. Every signing request is reviewed and manually approved by the project approver before signed binaries are published.

## Team roles

- **Committers and reviewers:** [Xdolil](https://github.com/Xdolil) owns and maintains the repository. Changes proposed by other contributors go through pull requests and are reviewed before they are merged.
- **Approvers:** [Xdolil](https://github.com/Xdolil) approves each signing request before a release is signed.

## Signed files

When a release is signed, SignPath signs two files from the same workflow run:

1. the application executable `ProjectX Player.exe`, shipped in `ProjectX-Player-<version>-portable.zip` and embedded in the installer;
2. the NSIS installer `ProjectX Player_<version>_x64-setup.exe`, built from the already signed executable.

The executable is submitted first. Once its signature is verified, the workflow builds the portable ZIP and the NSIS installer from that signed executable, then submits the installer as a second signing request. Both requests require manual approval.

The SignPath artifact configurations ([windows-binary.xml](signpath/windows-binary.xml) and [windows-installer.xml](signpath/windows-installer.xml)) enforce the product name `ProjectX Player` and the release version through PE metadata restrictions.

The ZIP archive itself is not signed: the workflow packages the signed executable, rebuilds the portable ZIP and computes SHA-256 checksums for both the installer and the portable ZIP after signing. The workflow checks both Authenticode signatures before creating the GitHub release. The uninstaller generated locally by the NSIS installer at installation time is created by NSIS on the user's machine and is not Authenticode-signed.

Releases published before the project is approved by SignPath Foundation are unsigned, and Windows SmartScreen may show "Unknown publisher" for them. Signed releases show **SignPath Foundation** as the publisher.

## Privacy

ProjectX Player has no user account, no telemetry and no advertising. The project does not operate any server and does not collect personal data.

SignPath Foundation asks projects to state: "This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it." ProjectX Player only contacts the third-party services listed below and never sends requests to the project maintainers.

- **Update check (automatic).** At startup and every six hours, the app requests the latest release metadata from the GitHub Releases API (`api.github.com`). The request carries no account or personal data beyond standard HTTPS request metadata (such as your IP address) processed by GitHub to deliver the response. No update is downloaded or installed automatically; clicking **Download** opens the release page in your browser.
- **Connection test (first launch and on request).** The first launch opens a connection test, and you can run it again from Settings. It measures your download speed against Cloudflare's speed test endpoint (`speed.cloudflare.com`).
- **Catalogs and metadata.** The Home and Discover pages load catalogs from the add-ons installed in the app, including the built-in add-ons (for example Cinemeta, WatchHub and Internet Archive). Opening a title requests metadata and images from TMDB (`api.themoviedb.org`, `image.tmdb.org`) and from the relevant add-on. The app uses the built-in TMDB API key or your own key if you enter one in Settings.
- **Playback sources.** When you add or play content, the app connects to the IPTV/M3U playlist URLs, stream URLs, magnet or torrent sources, torrent trackers and peers, and subtitle providers (such as OpenSubtitles) that you choose or that an installed add-on provides. Torrent streaming exchanges data with other peers, which necessarily reveals your IP address to them.
- **Trailers.** Clicking a trailer opens it on YouTube in your browser.
- **ffmpeg (optional).** If you choose to install ffmpeg from Settings, the app launches `winget`, which contacts Microsoft's package sources.

These third-party services apply their own privacy policies, including [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement), [TMDB](https://www.themoviedb.org/privacy-policy), [OpenSubtitles](https://www.opensubtitles.com/privacy), [Cloudflare](https://www.cloudflare.com/privacypolicy/) and [SignPath.io](https://about.signpath.io/privacy-policy). Add-on and IPTV providers' policies are set by their respective operators.

## Uninstall

The installer version can be removed from Windows **Settings → Apps → ProjectX Player → Uninstall**, and the portable version is removed by deleting its folder. See the [user guide](GUIDE.md#11-uninstall) for details.
