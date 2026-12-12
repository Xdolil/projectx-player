# Signature Windows : sortir de « Éditeur inconnu »

## Ce que la signature change (et ne change pas)

- Un `.exe` non signé déclenche SmartScreen (« Windows a protégé votre PC ») et, pour un
  nouvel éditeur, souvent un antivirus. La signature prouve qui publie le fichier et
  supprime « Éditeur inconnu ».
- Elle **ne garantit pas** zéro détection : la réputation se construit dans le temps, avec
  le **même certificat** et des binaires stables. Un lecteur de torrents peut en plus être
  classé « PUA » par certains antivirus, même signé.
- Un certificat auto-signé ne sert à rien : Windows ne lui fait pas confiance.
- La signature est nominative. Avec le certificat gratuit de SignPath Foundation, l'éditeur
  affiché est **SignPath Foundation**, pas Dolil. Pour afficher « Dolil », il faut un
  certificat OV/EV à son nom ou une validation d'identité Azure au nom de Dolil.

## Ce qui est déjà configuré

- `bundle.publisher = "Dolil"` → champ **CompanyName** du `.exe` (visible dans
  Propriétés → Détails).
- `bundle.copyright`, licence MIT incluse dans l'installateur (`licenseFile`).
- `mainBinaryName = "ProjectX Player"` → le binaire s'appelle `ProjectX Player.exe`.
- NSIS en installation par utilisateur (pas d'UAC), compression LZMA, 4 langues.
- Profil release déjà optimisé : `lto`, `codegen-units = 1`, `strip`, `panic = "abort"`.
- Version portable : voir `npm run portable` et `scripts/portable.mjs`.

## Option 1 — SignPath Foundation (gratuit, open source)

SignPath signe les projets open source via son propre certificat. Conditions principales
(voir <https://signpath.org/terms>) :

- licence OSI (MIT convient), dépôt **public**, projet maintenu, déjà publié et documenté ;
- aucun malware/PUP, pas de composant propriétaire ;
- MFA sur GitHub et SignPath, rôles auteur/relecteur/approbateur, approbation manuelle
  de chaque release ;
- binaires construits depuis les sources dans la CI (pas de build local envoyé) ;
- page « Code signing policy » sur la page d'accueil du projet ;
- réputation vérifiable : un projet tout neuf peut être refusé, et un lecteur de torrents
  peut être examiné de près.

Étapes :

1. Publier le dépôt sur GitHub en public (licence MIT, README, releases).
2. Créer la page de politique de signature avec la phrase imposée :
   « Free code signing provided by SignPath.io, certificate by SignPath Foundation »,
   les rôles de l'équipe et la politique de confidentialité.
3. Demander l'accès : <https://signpath.org/apply>.
4. Dans SignPath, connecter le dépôt GitHub, créer le projet, la politique de signature
   (`release-signing`) et la configuration d'artefacts (installateur NSIS + zip portable).
5. Ajouter dans GitHub : secret `SIGNPATH_API_TOKEN`, variable
   `SIGNPATH_ORGANIZATION_ID`.
6. Dans le workflow, envoyer l'artefact non signé puis le faire signer :

```yaml
- uses: actions/upload-artifact@v4
  id: a-signer
  with:
    name: projectx-non-signe
    path: |
      src-tauri/target/release/bundle/nsis/*.exe
      dist-portable/*/ProjectX Player.exe

- uses: signpath/github-action-submit-signing-request@v1
  with:
    api-token: ${{ secrets.SIGNPATH_API_TOKEN }}
    organization-id: ${{ vars.SIGNPATH_ORGANIZATION_ID }}
    project-slug: projectx-player
    signing-policy-slug: release-signing
    github-artifact-id: ${{ steps.a-signer.outputs.artifact-id }}
    output-artifact-directory: signe
```

Le workflow fourni (`.github/workflows/compiler.yml`) compile déjà l'installateur et le
portable ; il reste à ajouter ces deux étapes après l'upload. SignPath remplace les
fichiers listés dans la configuration d'artefacts : pour le portable, faire signer le
`.exe` puis reconstruire le zip (`Compress-Archive`), car on ne signe pas un zip.

## Option 2 — Azure Artifact Signing (ex-Trusted Signing)

Environ 10 $/mois (5 000 signatures), certificat géré par Microsoft.

- Public Trust : organisations aux États-Unis, Canada, UE, Royaume-Uni, Australie,
  Nouvelle-Zélande, Japon, Corée du Sud, Singapour, Suisse, Norvège, Israël.
  **Particuliers : États-Unis ou Canada uniquement.** En France, il faut donc une
  structure (SIREN, etc.) pour un particulier.
- Mise en place : abonnement Azure, identité validée (1 à 30 jours ouvrés), profil de
  certificat Public Trust. Voir
  <https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart>.

Tauri intègre l'outil officiel (recommandé par la doc Tauri) :

```sh
cargo install artifact-signing-cli
```

Variables `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, `AZURE_TENANT_ID`, puis :

```json
"bundle": {
  "windows": {
    "signCommand": "artifact-signing-cli -e https://weu.codesigning.azure.net -a MonCompte -c MonProfil -d ProjectX-Player %1"
  }
}
```

## Option 3 — Certificat OV/EV classique

Acheté chez une autorité de certification (Certum, SSL.com, DigiCert, Sectigo…).
Compter plusieurs centaines d'euros par an ; l'EV est plus cher et nécessite souvent un
token matériel. L'OV suffit pour supprimer « Éditeur inconnu ».

1. Faire vérifier l'identité (personne physique ou société).
2. Installer le certificat dans le magasin Windows (ou brancher le token).
3. Renseigner l'empreinte dans une config locale, jamais dans le dépôt :

```json
{
  "bundle": {
    "windows": {
      "certificateThumbprint": "EMPREINTE_SHA1",
      "digestAlgorithm": "sha256",
      "timestampUrl": "http://timestamp.digicert.com",
      "tsp": true
    }
  }
}
```

```sh
# fichier ignoré par Git : src-tauri/tauri.signature.json
npm run tauri build -- --bundles nsis --config src-tauri/tauri.signature.json
```

`signtool` vient du Windows SDK. Tauri signe alors le `.exe` de l'app et l'installateur.
Le certificat doit rester le même d'une version à l'autre pour construire la réputation.

## Signer aussi le `.exe` portable

Tauri signe les binaires pendant le packaging puis **restaure le binaire non signé** dans
`target/release`. Le zip portable doit donc être signé explicitement. `scripts/portable.mjs`
le fait si `PROJECTX_SIGN_CMD` est défini (`%1` = chemin du `.exe` à signer) :

```powershell
# Certificat dans le magasin Windows
$env:PROJECTX_SIGN_CMD = 'signtool sign /fd SHA256 /tr http://timestamp.digicert.com /td sha256 /sha1 EMPREINTE "%1"'

# Ou Azure Artifact Signing
$env:PROJECTX_SIGN_CMD = 'artifact-signing-cli -e https://weu.codesigning.azure.net -a MonCompte -c MonProfil -d ProjectX-Player "%1"'

npm run portable
```

Sans cette variable, le script affiche un avertissement et produit un portable non signé.
Le `.sha256` est généré après la signature, donc il correspond au zip publié.

Vérifier :

```powershell
Get-AuthenticodeSignature "dist-portable\ProjectX-Player-0.1.0-portable\ProjectX Player.exe" |
  Format-List Status, SignerCertificate
```

## Réduire les faux positifs antivirus

- Signer **l'installateur et le portable**, avec le même certificat et les mêmes
  métadonnées (éditeur, produit, version) à chaque release.
- Ne pas recompacter ni renommer un binaire signé (cela casse la signature).
- Pas d'UPX/packer (l'app n'en utilise pas), pas de ffmpeg embarqué dans le `.exe`
  (il est téléchargé séparément par winget) : moins de code suspect pour les heuristiques.
- Publier sur une page stable (GitHub Releases) avec le SHA-256 généré.
- Signaler un faux positif à Microsoft :
  <https://www.microsoft.com/en-us/wdsi/filesubmission> (choisir **Microsoft Defender
  SmartScreen**). Faire de même chez l'éditeur antivirus concerné.
- SmartScreen : une signature récente sans réputation peut encore afficher un avertissement.
  Il disparaît avec le temps et le nombre de téléchargements ; EV/Azure partent avec une
  meilleure réputation qu'un simple OV.

## Checklist de release

1. Même version dans `package.json`, `src-tauri/Cargo.toml` et `src-tauri/tauri.conf.json`.
2. `npm run installateur` → installateur signé (si certificat configuré).
3. `PROJECTX_SIGN_CMD` défini, puis `npm run portable` → zip + SHA-256.
4. Vérifier `Get-AuthenticodeSignature` sur les deux `.exe`.
5. Vérifier Propriétés → Détails : Dolil, ProjectX Player, version, MIT.
6. Publier les fichiers et les `.sha256` ; signaler les faux positifs si besoin.

## Sources

- Tauri — Windows code signing : <https://v2.tauri.app/distribute/sign/windows/>
- SignPath Foundation — conditions : <https://signpath.org/terms> et <https://signpath.org/apply>
- Azure Artifact Signing : <https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart>
- Microsoft Defender SmartScreen et soumission de fichiers :
  <https://learn.microsoft.com/en-us/windows/security/operating-system-security/virus-and-threat-protection/microsoft-defender-smartscreen/>
