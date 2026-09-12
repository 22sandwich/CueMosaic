# CueMosaic permissions

> Release audit: version 1.0.0, build 1. This document describes the macOS Safari Web Extension manifest.

CueMosaic requests two permissions in `src/manifest-v2-safari.json`.

| Permission | Why it is required | Scope |
| --- | --- | --- |
| `storage` | Saves layout, subtitle size, color, and default secondary-language preferences in Safari extension local storage. | Local extension storage on the user's Mac. |
| `https://www.netflix.com/*` | Lets the extension run early enough to observe player subtitle metadata, add the secondary subtitle selector, and render the selected second track. | HTTPS pages on the `www.netflix.com` host only. |

The same Netflix match pattern appears in `content_scripts.matches`. Netflix is a single-page application: a user can enter playback without a full page navigation, so limiting injection to `/watch/*` could miss the early page setup and subtitle metadata. The extension still performs its playback work only when a `/watch/` title is active.

The permission does not cover the bare `netflix.com` host, other Netflix subdomains, HTTP pages, or unrelated websites. The page-level script requests only subtitle URLs that the active Netflix player supplied. No broad CDN host permission is required in the Safari manifest.

`web_accessible_resources` exposes the packaged page script to the matching Netflix page so the content-script bridge can install it. It is a resource declaration, not an additional website or browser API permission.

CueMosaic does not request:

- `tabs` or `activeTab`
- `cookies`
- `webRequest` or declarative request modification
- `nativeMessaging`
- `<all_urls>`
- microphone, camera, location, downloads, browsing history, or clipboard access

`activeTab` is not a functional replacement here because subtitle metadata can arrive before a toolbar click. `nativeMessaging` is not declared because CueMosaic does not send Netflix or subtitle data to the containing macOS app.

## macOS capabilities

The generated Host App and Safari Extension targets enable App Sandbox and Hardened Runtime. The Release finalizer removes converter defaults for user-selected file access, native outgoing network access, and app-group registration because the native wrapper does not open user files, contact servers, or share data with the native extension. Safari website access remains governed by the manifest and the user's Safari permission choice.

Any future feature that adds a new permission must update this document and receive a new least-privilege review before release.
