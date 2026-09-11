<p align="center"><a href="README.md">English</a> · <a href="README_cn.md">中文</a></p>

# CueMosaic

CueMosaic adds a secondary subtitle selector to the Netflix player so two official subtitle tracks can be displayed at the same time. The primary product is a macOS Safari Web Extension; Chrome and Firefox builds remain available for development.

The extension uses only subtitle tracks that Netflix makes available for the current title, account, and region. It does not use machine translation, external subtitle providers, proxy services, or telemetry. Subtitle metadata and files are handled locally in the browser and fetched directly from Netflix's official URLs.

## Features

- Displays a second official subtitle track alongside Netflix's primary subtitle.
- Supports available text tracks and image-based tracks used by languages such as Chinese and Japanese.
- Integrates the secondary language list into the Netflix audio/subtitle menu.
- Supports Disabled, match Audio language, and Last Used selection modes.
- Refreshes subtitle metadata around player readiness and menu opening to handle delayed Safari metadata.
- Keeps the original Chrome and Firefox build targets available.

## Current status

The Safari extension, settings bridge, official subtitle discovery, automated tests, WebExtension builds, and native Xcode build have been verified locally. Real Safari has successfully displayed the available official secondary-track language list. Dual-track rendering, seeking, fullscreen, and episode transitions remain release acceptance checks; see [SAFARI.md](SAFARI.md).

No independently maintained Safari release from this repository is currently published in the App Store.

## Build

Requires Node.js 20.9 or later and npm.

```sh
git clone <repository-url>
cd <checkout-directory>
npm ci
npm test
npm run build
```

Generated output is written to `build/chrome`, `build/firefox`, and `build/safari`. These directories are build artifacts and are not committed.

For Safari packaging, Xcode development builds, extension enablement, testing, and diagnostics, follow [SAFARI.md](SAFARI.md). The generated Xcode project is local build output; source files, the Safari manifest, and the project generator remain tracked in this repository.

The native targets and shared scheme are named **CueMosaic** and **CueMosaic Extension**. Their Bundle IDs are `io.22sandwich.cuemosaic` and `io.22sandwich.cuemosaic.extension`.

## Privacy

- No analytics or remote logging.
- No collection of Netflix credentials, cookies, viewing history, or DRM/license data.
- No third-party subtitle or translation service.
- Settings remain in browser extension storage.
- Subtitle requests go directly from the Netflix page to official Netflix subtitle URLs.

Do not attach HAR files, cookies, complete manifests, or signed subtitle URLs to bug reports. The diagnostic guide in [SAFARI.md](SAFARI.md) lists the limited logs useful for troubleshooting.

## Project relationship

Maintained by **22sandwich**.

CueMosaic is based on [NflxMultiSubs](https://github.com/gmertes/NflxMultiSubs) by Dan Chen and Gert Mertes. The original project history, attribution, and MIT License are retained. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

This project is independently maintained and is not affiliated with, endorsed by, or sponsored by Netflix, Inc. Netflix and related marks belong to their respective owners.

## License

Licensed under the [MIT License](LICENSE). Copyright (c) 2021 Dan Chen, Gert Mertes.
