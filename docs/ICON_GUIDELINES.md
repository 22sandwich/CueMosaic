# CueMosaic app icon

> **Status: CONFIRMED AND IMPLEMENTED — Woven subtitle tiles.**

## Final direction

The icon uses two broad rounded subtitle tiles woven over and under each other to create a compact four-part mosaic. Aqua represents one subtitle layer, amber represents the other, and a deep navy base keeps the silhouette stable in light and dark surroundings.

| Role | Color |
| --- | --- |
| Background | `#12182A` deep navy |
| Primary tile | `#55D6C2` aqua |
| Secondary tile | `#FFBF69` amber |
| Optional highlight | `#F5F7FF` neutral |

The mark contains no text, flags, play symbol, Safari logo, Netflix `N`, Netflix red, or upstream icon material. It does not use a baked macOS corner mask; the operating system applies the presentation mask.

## Source and provenance

The artwork was generated specifically for CueMosaic on 2026-09-12 with OpenAI's image generation tool, then refined through a second project-specific prompt to add the solid navy base, simplify the weave, remove transparent fringe, and improve small-size clarity. No upstream or third-party artwork was supplied as a reference.

Tracked source and outputs:

- `assets/branding/CueMosaic-AppIcon-1024.png` — flattened 1024 × 1024 sRGB-compatible master.
- `assets/macos/AppIcon.appiconset/` — complete 10-slot macOS asset catalog from 16 × 16 through 512 × 512 @2x.
- `src/icon16.png`, `icon32.png`, `icon128.png`, and `icon.png` — WebExtension color icons.
- matching `*-gray.png` files — inactive WebExtension toolbar icons.

The Safari project generator copies the tracked AppIcon catalog into the generated host app. Generated Xcode output remains ignored because it can be reproduced from these assets.

## Construction and QA rules

- Keep the woven silhouette centered with broad safe margins.
- Preserve the over-under crossing; avoid simplifying it into a letter or generic four-petal symbol.
- Keep aqua and amber visually distinct, including in common color-vision conditions.
- Use the simplified grayscale export for the inactive toolbar state.
- Inspect actual-size exports at 16, 32, 64, 128, 256, 512, and 1024 px after any artwork change.
- Supply square artwork without baked corner rounding, device frames, shadows outside the canvas, or screenshots.

The 16px and 32px exports were visually inspected during Phase C. Both preserve two coordinated colored layers and the central crossing; their grayscale equivalents preserve the same silhouette.

## Prompt record

The final edit requested an original production master that preserved the woven aqua-and-amber mosaic, read as two broad rounded subtitle tiles, used a full-canvas `#12182A` base, removed transparency and fringe, kept subtle depth only at crossings, retained about 15% safe margin, and excluded text, third-party logos, flags, play symbols, speech-bubble tails, and watermarks.

## Rights and release checks

Retain the generation record and source files with the project. Before public release, run a current reverse-image and marketplace similarity review and confirm that the final asset satisfies the distribution terms and any applicable store requirements. Review the current [Apple app icon guidance](https://developer.apple.com/design/human-interface-guidelines/app-icons) before submission.
