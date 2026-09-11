# GitHub release process

## Repository relationship

The maintainer repository uses `origin`. The original project remains available as the read-only development upstream:

```text
upstream  https://github.com/gmertes/NflxMultiSubs.git
```

The complete upstream history and MIT License must remain intact. Pushes must target `origin`; never force-push or push derived work to `upstream`.

## Validation

Use Node.js 20.9 or later:

```sh
npm ci
npm test
npm run build
```

This checks the shared source and produces Chrome, Firefox, and Safari WebExtension artifacts. Generated `build/`, `dist/`, `safari-project/`, and Xcode DerivedData directories are not source and must remain untracked.

The GitHub Actions workflow performs only `npm ci`, `npm test`, and `npm run build`. It has read-only repository contents permission and contains no browser-store, GitHub Release, App Store, signing, or deployment step.

For the native macOS container, generate and validate the Safari project using [SAFARI.md](../SAFARI.md). Review every packager warning, build both app and extension targets, verify signing, and confirm that the packaged extension resources match `build/safari`.

## Release checklist

1. Confirm the final product name, repository name, icons, bundle identifiers, and version.
2. Run the automated validation commands above from a clean checkout.
3. Complete the real Safari acceptance checklist in [SAFARI.md](../SAFARI.md), including dual-track rendering, text/image subtitles, seeking, fullscreen, and episode transitions.
4. Re-scan tracked files for credentials, cookies, tokens, private keys, certificates, provisioning profiles, local paths, and generated output.
5. Confirm `origin` is the maintainer repository and `upstream` is `gmertes/NflxMultiSubs` before every push.
6. Prepare release notes with tested behavior, supported macOS/Safari versions, privacy behavior, and known limitations.

Never attach Netflix cookies, HAR files, complete playback manifests, signed subtitle URLs, Apple signing credentials, provisioning profiles, or store API keys to commits, build artifacts, issues, or releases.

## Tags and releases

Do not create a release tag solely to mark repository setup. Once the Safari acceptance checklist and release metadata are complete, use `v1.0.0-rc1` for the first stable TestFlight candidate. Create `v1.0.0` only after the release candidate is accepted for production.

Keep the repository private through branding, icon, bundle identifier, privacy review, signing, and App Store submission preparation. Changing visibility to public requires an explicit maintainer decision after a final source and history audit.

## Attribution and privacy

This project is maintained by 22sandwich and is based on NflxMultiSubs by Dan Chen and Gert Mertes under the MIT License. It is independently maintained and is not affiliated with, endorsed by, or sponsored by Netflix, Inc.

The extension uses official subtitle tracks exposed for the current Netflix account and region. It does not provide machine translation, third-party subtitles, telemetry, credential collection, or a subtitle proxy.
