# Windows code signing

ProjectX Player targets free code signing through the [SignPath Foundation](https://signpath.org).
The release workflow in [`.github/workflows/compiler.yml`](../.github/workflows/compiler.yml) already contains the
SignPath integration. Signing stays disabled until the project is approved and the GitHub configuration
described below exists.

## What signing changes

- An unsigned `.exe` triggers SmartScreen ("Windows protected your PC") and, for a new publisher, often
  antivirus warnings. A signature proves who published the file and removes "Unknown publisher".
- It does **not** guarantee zero detections: reputation builds over time, with the **same certificate** and
  stable binaries. A torrent player can still be flagged as a PUA by some antivirus products, even when signed.
- A self-signed certificate is useless: Windows does not trust it.
- The SignPath Foundation certificate is issued to **SignPath Foundation**, not Dolil. Windows shows
  **SignPath Foundation** as the publisher. Showing "Dolil" requires an OV/EV certificate in that name or
  Azure Artifact Signing identity validation.

## What is already configured

- `bundle.publisher = "Dolil"` and `bundle.copyright` in `src-tauri/tauri.conf.json`.
- NSIS per-user installation (no UAC), LZMA compression, four languages.
- Portable build script: `scripts/portable.mjs` (`npm run portable`).
- GitHub Actions release workflow that builds the executable, the installer and the portable ZIP, generates
  SHA-256 checksums and creates the GitHub release on tags.
- SignPath artifact configurations:
  - [docs/signpath/windows-binary.xml](signpath/windows-binary.xml) for the application executable;
  - [docs/signpath/windows-installer.xml](signpath/windows-installer.xml) for the NSIS installer.
- The required public policy page: [docs/CODE_SIGNING_POLICY.md](CODE_SIGNING_POLICY.md).

## Option 1 — SignPath Foundation (configured in CI)

SignPath signs open-source projects with its own certificate. Main conditions (see
<https://signpath.org/terms>):

- OSI-approved license (MIT works), public repository, maintained project, already released and documented;
- no malware/PUP and no proprietary components;
- MFA on GitHub and SignPath, clear author/reviewer/approver roles, manual approval for every signing request;
- binaries built from source in CI (all jobs on GitHub-hosted runners for OSS projects);
- a "Code signing policy" page on the project home page;
- verifiable reputation: a brand-new project can be rejected, and a torrent player may be reviewed closely.

Because the project must already be released in the form to be signed, the initial 0.1.0 release was published unsigned while the application is pending. Once approved, subsequent releases are signed through the workflow, with manual approval for each signing request.

### How the workflow signs

When the GitHub variable `SIGNPATH_ORGANIZATION_ID` is set, the workflow switches from the unsigned path to
two SignPath signing requests:

1. Build `ProjectX Player.exe` without bundling (`tauri build --no-bundle --no-sign`), mark it with the NSIS
   bundle-type marker, upload it and submit the first signing request (`windows-binary`).
2. Verify the Authenticode signature, restore the signed executable, build the portable ZIP from it, then
   build the NSIS installer from the signed executable with
   `tauri bundle --bundles nsis --no-sign --no-binary-patching`. The workflow verifies that the signed
   executable was not modified while bundling.
3. Upload the installer and submit the second signing request (`windows-installer`).
4. Verify the installer signature, write `.sha256` checksums for both the installer and the portable ZIP,
   publish the workflow artifact and, on a `v*` tag, create the GitHub release.

Both requests require manual approval in SignPath. Each PE file is checked against the product name
`ProjectX Player` and the release version through the metadata restrictions in the artifact configuration XML.

### Setup checklist

1. Publish an initial release of the project on GitHub (the 0.1.0 release is unsigned).
2. Apply at <https://signpath.org/apply> with the repository URL and the code signing policy page URL.
3. After approval, install the SignPath GitHub App and link the repository to the SignPath project.
4. Create the project (`projectx-player`), the signing policy (`release-signing`) with manual approval, and
   the two artifact configurations from `docs/signpath/windows-binary.xml` and
   `docs/signpath/windows-installer.xml` (`windows-binary` and `windows-installer`).
5. Add the GitHub secret and variables:

   | Name | Kind | Value |
   | --- | --- | --- |
   | `SIGNPATH_API_TOKEN` | Secret | SignPath REST API token for a user with submitter permissions |
   | `SIGNPATH_ORGANIZATION_ID` | Variable | SignPath organization ID — also enables signing in the workflow |
   | `SIGNPATH_PROJECT_SLUG` | Variable (optional) | Defaults to `projectx-player` |
   | `SIGNPATH_SIGNING_POLICY_SLUG` | Variable (optional) | Defaults to `release-signing` |
   | `SIGNPATH_BINARY_ARTIFACT_CONFIGURATION_SLUG` | Variable (optional) | Defaults to `windows-binary` |
   | `SIGNPATH_INSTALLER_ARTIFACT_CONFIGURATION_SLUG` | Variable (optional) | Defaults to `windows-installer` |

6. Test with a tag or a manual `workflow_dispatch` run. Confirm both SignPath requests are approved, both
   Authenticode checks pass (publisher **SignPath Foundation**) and the release assets contain the signed
   installer, the portable ZIP and both `.sha256` files.

If SignPath changes a slug or asks for a different certificate subject, adjust the variables or the check in
the workflow accordingly.

## Option 2 — Azure Artifact Signing (formerly Trusted Signing)

About $10/month (5,000 signatures), certificate managed by Microsoft.

- Public Trust: organizations in the United States, Canada, the EU, the United Kingdom, Australia, New Zealand,
  Japan, South Korea, Singapore, Switzerland, Norway and Israel. **Individuals: United States or Canada only.**
  In France, an individual therefore needs a registered structure (SIREN, etc.).
- Setup: Azure subscription, validated identity (1–30 business days), Public Trust certificate profile. See
  <https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart>.

Tauri supports the official tool through `bundle.windows.signCommand`:

```sh
cargo install artifact-signing-cli
```

Set `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET` and `AZURE_TENANT_ID`, then configure:

```json
"bundle": {
  "windows": {
    "signCommand": "artifact-signing-cli -e https://weu.codesigning.azure.net -a MyAccount -c MyProfile -d ProjectX-Player %1"
  }
}
```

## Option 3 — Classic OV/EV certificate

Buy one from a certificate authority (Certum, SSL.com, DigiCert, Sectigo, etc.). Expect several hundred euros
per year; EV is more expensive and usually requires a hardware token. OV is enough to remove "Unknown
publisher".

1. Validate your identity (individual or company).
2. Install the certificate in the Windows store (or plug in the token).
3. Put the thumbprint in a local config file that is never committed:

```json
{
  "bundle": {
    "windows": {
      "certificateThumbprint": "SHA1_THUMBPRINT",
      "digestAlgorithm": "sha256",
      "timestampUrl": "http://timestamp.digicert.com",
      "tsp": true
    }
  }
}
```

```sh
# Git-ignored file: src-tauri/tauri.signature.json
npm run tauri build -- --bundles nsis --config src-tauri/tauri.signature.json
```

`signtool` comes from the Windows SDK. Tauri then signs the app executable and the installer. Keep the same
certificate across versions to build reputation.

## Signing the portable executable locally

Tauri signs binaries during packaging and then **restores the unsigned binary** in `target/release`.
`scripts/portable.mjs` signs the portable executable when `PROJECTX_SIGN_CMD` is set (`%1` is the path of the
`.exe` to sign):

```powershell
# Certificate in the Windows certificate store
$env:PROJECTX_SIGN_CMD = 'signtool sign /fd SHA256 /tr http://timestamp.digicert.com /td sha256 /sha1 THUMBPRINT "%1"'

# Or Azure Artifact Signing
$env:PROJECTX_SIGN_CMD = 'artifact-signing-cli -e https://weu.codesigning.azure.net -a MyAccount -c MyProfile -d ProjectX-Player "%1"'

npm run portable
```

Without `PROJECTX_SIGN_CMD`, the script warns and produces an unsigned portable ZIP. The CI instead passes
`PROJECTX_PORTABLE_EXE` to package the already signed executable downloaded from SignPath. The `.sha256` file
is always generated after signing, so it matches the published ZIP. The workflow generates the installer
`.sha256` the same way.

Verify a signature:

```powershell
Get-AuthenticodeSignature "dist-portable\ProjectX-Player-0.1.0-portable\ProjectX Player.exe" |
  Format-List Status, SignerCertificate
```

## Reducing antivirus false positives

- Sign **both the executable and the installer**, with the same certificate, product name and version on
  every release. The portable executable also carries `Dolil` as `CompanyName`; the NSIS installer leaves
  `CompanyName` blank.
- Do not repack or rename a signed binary (that breaks the signature).
- No UPX/packer and no embedded ffmpeg (ffmpeg is installed separately with winget), which gives
  heuristics less suspicious code to flag.
- Publish on a stable page (GitHub Releases) with SHA-256 checksums.
- Report false positives to Microsoft:
  <https://www.microsoft.com/en-us/wdsi/filesubmission> (choose **Microsoft Defender SmartScreen**), and to
  the relevant antivirus vendor.
- SmartScreen: a new signature without reputation can still show a warning. It fades over time and downloads;
  EV/Azure start with a stronger reputation than a plain OV certificate.

## Release checklist

1. Same version in `package.json`, `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json`.
2. Local checks pass (`npm run build`, Rust tests, Clippy).
3. Tag `v<version>` and push it to trigger the `Compiler` workflow.
4. If SignPath is enabled, approve both signing requests in SignPath.
5. Confirm the workflow succeeds; if signing is enabled, confirm both Authenticode checks passed.
6. Check the release assets: `ProjectX.Player_<version>_x64-setup.exe` with its `.sha256`, and
   `ProjectX-Player-<version>-portable.zip` with its `.sha256`. GitHub replaces spaces in uploaded asset
   names with dots; the installer checksum file must reference the dotted asset name.
7. Verify Properties → Details: product name `ProjectX Player`, the release version and the copyright
   `© 2026 Dolil — ProjectX Player (MIT)`. The portable executable also lists `Dolil` as `CompanyName`; the
   installer leaves `CompanyName` blank. Report false positives if needed.

## Sources

- SignPath Foundation — conditions: <https://signpath.org/terms> and <https://signpath.org/apply>
- SignPath — GitHub integration: <https://docs.signpath.io/trusted-build-systems/github>
- SignPath — artifact configuration reference: <https://docs.signpath.io/artifact-configuration/reference>
- Tauri — Windows code signing: <https://v2.tauri.app/distribute/sign/windows/>
- Azure Artifact Signing: <https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart>
- Microsoft Defender SmartScreen and file submission:
  <https://learn.microsoft.com/en-us/windows/security/operating-system-security/virus-and-threat-protection/microsoft-defender-smartscreen/>
