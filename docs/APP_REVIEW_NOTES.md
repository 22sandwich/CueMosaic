# CueMosaic App Review Notes

> Draft for App Store Connect. Do not place real account credentials in this file or the repository.

## Build under review

- App: CueMosaic
- Marketing version: 1.0.0
- Build: 1
- macOS Host App Bundle ID: `io.22sandwich.cuemosaic`
- Safari Extension Bundle ID: `io.22sandwich.cuemosaic.extension`

## Purpose

CueMosaic is a macOS Safari Web Extension that lets a user display a second subtitle track alongside Netflix's primary subtitle. It uses only the official subtitle tracks made available by Netflix for the title, profile, account, and region currently in use.

## Enable the extension

1. Launch CueMosaic once.
2. Use the button in the containing app to open Safari Settings, or open Safari > Settings > Extensions.
3. Enable CueMosaic.
4. Grant CueMosaic access to `www.netflix.com` when Safari asks. “Always Allow on This Website” is the easiest setting for review.

## Test in Netflix

1. Sign in to Netflix in Safari and start a title that offers at least two subtitle languages.
2. Open the player's Audio & Subtitles menu.
3. Under **Secondary Subtitles**, choose a language different from the primary Netflix subtitle. If the list is initially empty while player metadata loads, leave the menu open briefly or reopen it; CueMosaic refreshes the list automatically.
4. Confirm that both the Netflix primary subtitle and the CueMosaic secondary subtitle appear during playback.
5. Open the CueMosaic toolbar popup to change layout, size, text color, or the default secondary-language mode. These preferences remain on the device in Safari extension storage.

The available tracks vary by title, Netflix profile, account, and region. CueMosaic does not create or translate a missing language.

## Content and playback behavior

- No machine translation is performed.
- No external subtitle provider, subtitle proxy, or CueMosaic backend is used.
- CueMosaic does not bypass regional availability or account restrictions.
- CueMosaic does not decrypt, download, modify, or bypass Netflix DRM.
- CueMosaic does not replace or modify the Netflix video playback pipeline. It adds a subtitle overlay in the page.

## Privacy and permissions

CueMosaic has no analytics, tracking, advertising, account system, or remote logging. It does not collect Netflix credentials, cookies, viewing history, DRM data, subtitle content, or complete manifests. The Safari extension requests local `storage` and access to `https://www.netflix.com/*`; see `PRIVACY.md` and `docs/PERMISSIONS.md`.

## Review account

No credentials are stored in the app or repository. If App Review cannot use its own Netflix test account, the maintainer must provide a dedicated review account later through the secure **App Review Information** fields in App Store Connect and remove or rotate it after review. This is a manual pre-submission item.

## Attribution

CueMosaic is independently maintained by 22sandwich. It is based on NflxMultiSubs by Dan Chen and Gert Mertes under the MIT License. Copyright (c) 2021 Dan Chen, Gert Mertes.

CueMosaic is not affiliated with, endorsed by, or sponsored by Netflix, Inc.
