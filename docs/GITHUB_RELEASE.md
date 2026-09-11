# CueMosaic release process

## Current repository state

The maintainer repository has not been created. `origin` must remain absent until the maintainer approves a final repository name and explicitly authorizes creation. The original project is retained as read-only development upstream:

```text
upstream  https://github.com/gmertes/NflxMultiSubs.git
```

Never force-push or push derived work to `upstream`. Keep the complete upstream history, MIT License, and third-party notices intact.

## Validation

Use Node.js 20.9 or later:

```sh
npm ci
npm test
npm run build
```

This produces Chrome, Firefox, and Safari WebExtension artifacts. Generated `build/`, `dist/`, `safari-project/`, and DerivedData directories remain untracked.

Generate and validate the native container with [SAFARI.md](../SAFARI.md). Confirm the `CueMosaic` scheme, the `CueMosaic` and `CueMosaic Extension` targets, both final Bundle IDs, the host AppIcon catalog, signing, and packaged extension resources.

GitHub Actions performs only `npm ci`, `npm test`, and `npm run build`, with read-only repository permissions. It contains no browser-store, GitHub Release, App Store, signing, or deployment step.

## Release checklist

1. Repeat the CueMosaic trademark and marketplace screen described in [BRANDING.md](BRANDING.md).
2. Confirm the repository name, release version, support URL, privacy URL, screenshots, and App Store metadata.
3. Run automated validation from a clean checkout.
4. Complete the real Safari acceptance checklist in [SAFARI.md](../SAFARI.md), including first-menu readiness, dual-track rendering, text/image subtitles, seeking, fullscreen, and episode transitions.
5. Review both Bundle IDs and signing/provisioning in the Apple Developer account.
6. Re-scan tracked files and history for credentials, cookies, tokens, private keys, certificates, provisioning profiles, local paths, and generated output.
7. Prepare release notes with tested behavior, supported macOS/Safari versions, privacy behavior, attribution, and known limitations.

Never attach Netflix cookies, HAR files, complete playback manifests, signed subtitle URLs, Apple signing credentials, provisioning profiles, or store API keys to commits, artifacts, issues, or releases.

## Private repository and release UI

While the new repository is private or does not exist, do not display a Source Code or GitHub link in CueMosaic's extension UI, host app UI, Help page, App Store metadata, or other product CTA. The source link can be reconsidered only after an explicit repository-visibility decision.

Do not create a release tag solely for repository setup. Use `v1.0.0-rc1` only after the Safari acceptance checklist and release metadata are complete, and create `v1.0.0` only after the release candidate is approved for production.

## Attribution and privacy

CueMosaic is maintained by 22sandwich and is based on NflxMultiSubs by Dan Chen and Gert Mertes under the MIT License. It is independently maintained and is not affiliated with, endorsed by, or sponsored by Netflix, Inc.

The extension uses official subtitle tracks exposed for the current Netflix account and region. It does not provide machine translation, third-party subtitles, telemetry, credential collection, or a subtitle proxy.
