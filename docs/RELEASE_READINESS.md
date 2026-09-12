# CueMosaic 1.0.0 release readiness

Audit date: September 12, 2026

Status: **Unsigned Release build verified; not yet ready for a signed App Store archive or upload.**

## Release identity

| Field | Value |
| --- | --- |
| Product | CueMosaic |
| Marketing version | 1.0.0 |
| Build | 1 |
| Host App Bundle ID | `io.22sandwich.cuemosaic` |
| Safari Extension Bundle ID | `io.22sandwich.cuemosaic.extension` |
| Xcode scheme | CueMosaic |

The npm/package version becomes the Safari manifest version. The Xcode finalizer maps the same user-facing version to `MARKETING_VERSION` and maps build 1 to `CURRENT_PROJECT_VERSION` for both targets.

## Platform recommendation

Recommended minimum: **macOS 11.0 with Safari 14 or later**.

Safari Web Extensions were introduced in Safari 14. The Safari Release build uses Manifest V2 and does not depend on the Safari 15.4 Manifest V3 additions. The native wrapper guards its newer Safari-settings wording with an availability check, and the Safari subtitle download path does not depend on the non-Safari `Promise.any` branch. macOS 11 is the clean baseline that shipped with Safari 14 and avoids relying on a separately upgraded Safari on macOS 10.14 or 10.15.

The generated project's current targets remain inconsistent: the host inherits macOS 26.5 while the extension Info.plist declares macOS 10.14. The compiled extension binary already has a macOS 11.0 load-command minimum, which confirms that 10.14 is not an accurate shipping declaration. Do not publish with this split. After the maintainer confirms the recommendation, set both targets to macOS 11.0 and test the signed app on the oldest supported system. This deployment-target change is intentionally pending confirmation.

Apple references: [Safari Web Extensions](https://developer.apple.com/documentation/safariservices/safari-web-extensions), [Safari 14 WebExtension introduction](https://webkit.org/blog/11340/new-webkit-features-in-safari-14/).

## Signing and capabilities

- Both targets use Automatic Signing.
- Both targets enable App Sandbox and Hardened Runtime.
- The Release finalizer removes converter defaults for user-selected file access, native outgoing network access, and app-group registration because the native targets do not use those capabilities.
- No certificate, private key, provisioning profile, Team ID, or Apple credential is stored in the repository.
- A Development Team is not selected. The maintainer must sign into Xcode and select the same paid Apple Developer team for both targets.

Automatic Signing is appropriate for the first TestFlight/App Store submission. Xcode must confirm the two exact Bundle IDs are available to the selected team and create the distribution provisioning assets.

Apple requires App Sandbox for Mac App Store distribution: [Configuring the macOS App Sandbox](https://developer.apple.com/documentation/xcode/configuring-the-macos-app-sandbox).

## Permissions and privacy

The Safari manifest requests only `storage` and `https://www.netflix.com/*`. It does not request broad browsing, tabs, cookies, request interception, native messaging, or protected-device access. See `docs/PERMISSIONS.md`.

The source audit found no analytics, tracking, CueMosaic backend, account system, subtitle proxy, machine translation, credential collection, or third-party runtime SDK. Release WebExtension logging is disabled; native message logging is removed. The current native source does not call a Required Reason API, so no privacy manifest is added. See `PRIVACY.md`.

## Attribution and assets

- The complete macOS AppIcon catalog contains all ten required 16–1024 px representations.
- The About/Help content identifies CueMosaic and retains the upstream credit and Netflix non-affiliation statement.
- `LICENSE` remains the upstream MIT License.
- `THIRD_PARTY_NOTICES.md` retains `Copyright (c) 2021 Dan Chen, Gert Mertes` and the independent-maintainer notice.

## Validation performed

- Safari production WebExtension build: passed.
- Embedded manifest: CueMosaic 1.0.0 with only `storage` and `https://www.netflix.com/*` permissions.
- Production JavaScript scan: no `console.log`, `console.warn`, `console.error`, or `console.debug` calls remain.
- Xcode Release build for Apple silicon with code signing disabled: passed, including embedded-extension validation and AppIcon compilation.
- Built Host App and Extension Info.plists: exact Bundle IDs and version 1.0.0 (1).

The unsigned build validates code, resources, Info.plist generation, and embedding. It does not validate Developer Team ownership, distribution certificates, provisioning, signed entitlements, App Store receipt behavior, or App Store Connect acceptance.

## Remaining blockers

1. Confirm the recommended minimum macOS 11.0 target, apply it to both targets, and test on that minimum system.
2. Sign in to the Apple Developer account in Xcode and select the same Team for both targets.
3. Verify Automatic Signing can register both Bundle IDs and produce Mac App Store distribution provisioning.
4. Run a signed Release Archive, then use Organizer's **Validate App** action. Do not upload until the validation result has been reviewed.
5. Complete real-Safari acceptance tests for dual-track rendering, seeking, fullscreen behavior, episode transitions, delayed metadata, and popup persistence.
6. Provide public Support and Privacy Policy URLs and prepare App Store screenshots.
7. Decide whether App Review needs a dedicated Netflix test account and, if so, enter it only in App Store Connect's secure review fields.
8. Create the App Store Connect app record and complete App Privacy/age-rating/export-compliance answers when the maintainer authorizes that phase.

Until blockers 1–4 are complete, Product > Archive is not considered submission-ready even if an unsigned Release compilation succeeds.
