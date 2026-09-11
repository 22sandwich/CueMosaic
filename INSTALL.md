# CueMosaic development installation

CueMosaic has no public store release yet. Do not use the original project's Chrome or Firefox store listings for this independently maintained build.

## Safari

Build and generate the native container:

```sh
npm ci
npm run build:safari
npm run safari:project
open safari-project/CueMosaic/CueMosaic.xcodeproj
```

Run the **CueMosaic** scheme for **My Mac**, then enable CueMosaic in Safari and grant access to `www.netflix.com`. Signing, permissions, testing, and diagnostics are documented in [SAFARI.md](SAFARI.md).

## Chrome

Run `npm run build`, open `chrome://extensions`, enable Developer mode, select **Load unpacked**, and choose `build/chrome`.

## Firefox

Run `npm run build`, open `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on**, and choose `build/firefox/manifest.json`.

The Chrome and Firefox paths are development builds. No automated browser-store publishing is configured.
