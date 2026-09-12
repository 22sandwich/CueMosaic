# CueMosaic Privacy Policy

Last updated: September 12, 2026

CueMosaic does not collect, sell, share, or transmit personal data to the maintainer. The app has no analytics, advertising SDK, tracking code, user account system, remote logging service, or CueMosaic-operated backend.

## Data handled on the device

- Layout, subtitle size, color, and secondary-language preferences are stored in Safari extension local storage on the user's Mac.
- Subtitle metadata needed for the current Netflix playback session is held in memory. It is not persisted by CueMosaic after the page or browser process ends.
- Subtitle files are requested directly by the Netflix page from subtitle URLs supplied for the current title, account, and region. CueMosaic does not proxy or upload those files.

Resetting settings clears the saved CueMosaic preferences back to their defaults. Uninstalling the extension removes its local extension storage according to Safari's normal behavior.

## Netflix account and playback data

CueMosaic does not ask for, read, store, or transmit Netflix usernames, passwords, credentials, cookies, payment information, viewing history, DRM data, or license data. It does not provide machine translation, an external subtitle catalog, or a way to bypass account or regional availability.

The extension can read and modify pages on `https://www.netflix.com/*` only after the user grants Safari website access. This access is required to discover the subtitle tracks made available in the current player and render a second selected track.

## Diagnostics

App Store Release builds do not write CueMosaic playback, subtitle, settings, manifest, or URL diagnostics to the browser or native system console. Developers can explicitly create a local debug build for troubleshooting; debug output is local and is not transmitted to CueMosaic or any third party. Signed subtitle URLs and raw exceptions are redacted in Safari debug output.

## Apple privacy declarations

The current native macOS wrapper uses Apple system frameworks only and does not use a Required Reason API identified by the source audit. The extension has no third-party runtime SDK that requires a privacy manifest. CueMosaic therefore does not include a `PrivacyInfo.xcprivacy` file at this time; this assessment must be repeated against the final archive before submission.

For App Store privacy answers, the current implementation supports **Data Not Collected**. The answer must be rechecked if analytics, crash reporting, a backend, remote support diagnostics, or another third-party SDK is added.

## Contact

A public support and privacy-policy URL will be added before App Store submission. Until then, this repository copy is the canonical privacy-policy draft.

CueMosaic is independently maintained by 22sandwich and is not affiliated with, endorsed by, or sponsored by Netflix, Inc.
