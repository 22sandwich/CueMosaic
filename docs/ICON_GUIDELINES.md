# App icon guidelines

> **Status: PROVISIONAL — no final icon direction has been confirmed.**
>
> These concepts are original design directions, not finished artwork. Do not replace source icons, rename the Xcode project, or create App Store assets until the user confirms a direction.

## Brand attributes

The icon should communicate two synchronized language layers, calm readability, and local utility. It should feel native beside modern macOS apps without copying Apple, Netflix, another subtitle product, or the upstream NflxMultiSubs icon.

Desired qualities:

- Clear at 16–32 px, with one dominant silhouette.
- Two related elements that read as a coordinated pair.
- Calm and precise rather than entertainment-branded or promotional.
- Works without text, flags, service logos, or a play-button cliché.
- Compatible with default, dark, clear, and tinted system appearances.

## Original concepts

All concepts are **PROVISIONAL**.

### 1. Woven subtitle tiles — recommended

Two broad rounded ribbons represent subtitle lines. One passes visually over the other at the center, forming a compact woven tile or four-cell mosaic. The upper ribbon uses cool aqua and the lower ribbon uses warm amber; the crossing point creates a small shared highlight.

Why it works: it conveys two lines, synchronization, and the `CueMosaic` idea without letters. Its broad geometry remains recognizable at extension-toolbar sizes.

Risk to avoid: do not form an `N`, use a ribbon fold resembling Netflix's mark, or use Netflix red/black.

### 2. Offset cue cards

Two small rounded caption cards overlap diagonally, each containing one thick abstract baseline and one dot. The rear card is shifted upward-left, while the front card is shifted downward-right.

Why it works: immediately suggests paired caption layers and remains independent of any streaming service.

Risk to avoid: speech-bubble tails can make it look like a chat app; use subtitle cards without tails.

### 3. Paired glyph brackets

Two mirrored bracket-like shapes contain contrasting abstract glyph strokes. Their inner edges align on one vertical timing axis.

Why it works: emphasizes two writing systems and suits the provisional `PairGlyph` name.

Risk to avoid: literal Latin/Chinese characters introduce localization and legibility problems. Keep the strokes abstract.

### 4. Split-light captions

A single soft beam or prism enters from the top and resolves into two solid horizontal caption bars near the bottom.

Why it works: conveys one scene becoming readable in two language layers, with a polished macOS feel.

Risk to avoid: excessive gradients and thin light rays disappear at 16 px.

### 5. Synchronized cue tracks

Two short horizontal cue blocks sit on parallel tracks and meet one shared vertical playhead. The shape is simplified until it reads as a symbol rather than a timeline screenshot.

Why it works: communicates timing accuracy and two independent official tracks.

Risk to avoid: a prominent triangular play symbol would make the app look like a generic media player.

### 6. Folded caption plane

One rounded rectangular plane folds once, revealing a second colored underside. Two bold horizontal cutouts represent the primary and secondary subtitle positions.

Why it works: maps naturally to the provisional `CaptionFold` name and can create useful depth in Icon Composer.

Risk to avoid: keep the fold geometric and avoid a ribbon silhouette associated with an existing media brand.

## Recommended direction

Use **Woven subtitle tiles — PROVISIONAL** as the final-direction recommendation. It pairs best with the provisional primary name `CueMosaic`, gives the brand a distinctive nonverbal mark, and explains the feature at small sizes more clearly than a monogram.

Suggested palette:

| Role | Color | Purpose |
| --- | --- | --- |
| Background | `#12182A` | Deep navy with enough separation from pure black. |
| Primary tile | `#55D6C2` | Cool aqua for the first language layer. |
| Secondary tile | `#FFBF69` | Warm amber for the second language layer. |
| Shared highlight | `#F5F7FF` | Small neutral intersection accent. |

The palette is provisional. Test it for contrast, color-vision differentiation, dark appearance, tinted appearance, and grayscale recognition before adoption.

## Construction guidance

Apple's current icon system uses a 1024 × 1024 px square layout for iOS, iPadOS, and macOS, with system masking and layered appearances. Follow the current [Apple Human Interface Guidelines for app icons](https://developer.apple.com/design/human-interface-guidelines/app-icons) and start from current Apple Design Resources rather than an old static template.

- Build master artwork as clean vector layers; SVG is preferred for imported artwork.
- Keep the main mark within roughly the central 72% of the canvas during exploration, then validate with Apple's current grid.
- Supply square, unmasked layers. Do not bake rounded corners, system shadows, glass, blur, or specular effects into source layers.
- Center the dominant silhouette and use a small number of broad shapes.
- Avoid fine strokes, small text, flags, screenshots, photographs, faces, and detailed language characters.
- Keep the same core silhouette across default, dark, clear, and tinted variants.
- Convert any essential lettering to outlines, although the recommended concept contains no letters.
- Use sRGB for baseline delivery; evaluate Display P3 only after the base palette is stable.

Suggested layer order for Apple's [Icon Composer workflow](https://developer.apple.com/documentation/Xcode/creating-your-app-icon-using-icon-composer):

1. `01-background`
2. `02-rear-subtitle-tile`
3. `03-front-subtitle-tile`
4. `04-shared-highlight`

Icon Composer should apply platform materials and dynamic effects. If the deployment target requires the existing asset-catalog path, retain a flattened export and verify the generated fallback on supported macOS versions.

## Required size checks

Review the icon at actual rendered sizes, not only at 1024 px:

- 1024 px: App Store/master review
- 512 and 256 px: Finder and larger system contexts
- 128 and 64 px: Finder and settings contexts
- 32 and 16 px: Safari extension toolbar and smallest contexts

At 16 px, the pass condition is that two coordinated tiles and their crossing remain visible. Decorative highlights may be removed from the smallest raster exports if they create noise, while the core silhouette must stay consistent.

## Independence and rights

- Create the final geometry from scratch and retain editable source files and a dated design log.
- Do not reuse the upstream icon, Netflix artwork, the Netflix `N`, streaming-service screenshots, Apple hardware, Apple symbols, emoji, or third-party icon packs without an appropriate license.
- Avoid Netflix red-on-black as the identifying palette and avoid any ribbon shape that creates affiliation confusion.
- Run reverse-image and marketplace similarity checks on the final artwork before release.
- Confirm ownership or written license for every delivered visual asset.

Apple requires unique metadata and prohibits copycat or unauthorized third-party names and imagery; see the [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/). The U.S. Copyright Office explains that original logo artwork may receive copyright protection while names and short phrases are generally trademark questions; see its [copyright FAQ](https://www.copyright.gov/help/faq/faq-protect.html).

## Deliverables after approval

After the user confirms the name and direction, prepare:

- Editable layered vector masters.
- An Icon Composer document or reviewed `Assets.xcassets` source, selected according to the final deployment target.
- Default, dark, clear, and tinted previews.
- Flattened 1024 px PNG reference.
- Required Safari extension raster sizes.
- A contact sheet showing the icon at 16, 32, 64, 128, 256, 512, and 1024 px.
- A short rights/provenance note identifying the creator and source files.

## Acceptance gate

Do not implement an icon merely because this document recommends one. The next action requires the user's explicit confirmation of both the final product name and the icon direction.
