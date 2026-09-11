# CueMosaic branding

> **Status: CONFIRMED for Phase C — product name and icon direction approved by the maintainer on 2026-09-12.**
>
> Repository creation, public launch, store submission, tags, and releases remain separate approval gates.

## Final product name

**CueMosaic** is the consumer-facing name for the macOS host app, Safari extension, Chrome and Firefox development builds, documentation, metadata drafts, and release materials.

The name combines timed subtitle cues with the visual idea of two language layers forming one readable composition. It does not contain a streaming-service name and remains usable if the product later supports another compatible page.

Use the spelling `CueMosaic` in UI and prose. Use lowercase `cuemosaic` only where tooling requires a lowercase package or identifier component.

## Final identifiers

| Component | Name | Bundle ID |
| --- | --- | --- |
| macOS host app | CueMosaic | `io.22sandwich.cuemosaic` |
| Safari extension | CueMosaic Extension | `io.22sandwich.cuemosaic.extension` |
| Xcode shared scheme | CueMosaic | — |
| npm package metadata | `cuemosaic` | — |

The Phase C preflight found no occurrence of either final Bundle ID in the repository or in Spotlight's local application index before application. Apple Developer and App Store Connect uniqueness still must be checked when those records are created.

## Product position

CueMosaic displays two subtitle tracks that Netflix makes available for the current title, account, and region. It does not provide machine translation, an external subtitle catalog, a subtitle proxy, or telemetry.

Recommended short line: **Two official subtitle tracks, displayed together.** Here, “official” describes the subtitle tracks and must never imply that the extension is an official Netflix product.

## Trademark and confusion risk

`CueMosaic` is more distinctive than a purely descriptive dual-subtitle name, but this project does not claim legal clearance or registration. Similarity analysis must consider appearance, sound, meaning, related software goods, and the markets where the app will ship. Search results and registrations can change.

Before public launch or significant marketing spend:

1. Repeat exact and phonetic searches for `CueMosaic`, `Cue Mosaic`, and `Q Mosaic` in WIPO, USPTO, and relevant national or regional trademark registers.
2. Recheck the Mac App Store, browser extension stores, GitHub, package registries, domains, and general web results.
3. Review related software marks, especially the intended Class 9 scope, with qualified trademark counsel where appropriate.
4. Confirm the chosen repository name, support domain, and product handles after the clearance screen.

Apple prohibits misleading metadata, copycat representations, and unauthorized third-party marks. See the [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/).

## Netflix and upstream independence

- Do not use `Netflix` in the product name, the Netflix `N`, Netflix red-on-black trade dress, or wording such as “official Netflix extension.”
- Functional compatibility copy may name Netflix when accompanied by the independent-maintenance and non-affiliation statement.
- Do not use a Netflix or upstream repository link as a CueMosaic product CTA.
- Keep `NflxMultiSubs` in technical history, source-level compatibility identifiers where changing them risks core behavior, the MIT attribution, and `THIRD_PARTY_NOTICES.md`.
- Retain this statement in user-facing legal/about material: CueMosaic is independently maintained and is not affiliated with, endorsed by, or sponsored by Netflix, Inc.

## Attribution

CueMosaic is maintained by 22sandwich and is based on NflxMultiSubs by Dan Chen and Gert Mertes under the MIT License. The full upstream history remains in Git, and these files remain part of the release source:

- `LICENSE`, including `Copyright (c) 2021 Dan Chen, Gert Mertes`
- `THIRD_PARTY_NOTICES.md`
- the independent-maintainer and Netflix non-affiliation statements

## Release-use gate

The brand is approved for implementation. Public release still requires refreshed trademark screening, support and privacy URLs, final store screenshots, signing/provisioning, real Safari acceptance testing, and explicit approval for any repository creation or Apple upload.
