# MultiVault — Upwork portfolio pack

Everything needed to publish this project as an Upwork portfolio item: images, copy,
and the source used to generate the images.

**Start with [UPWORK-FORM.md](UPWORK-FORM.md)** — it walks the portfolio form field by
field with paste-ready text and measured character counts.

```
upwork/
├─ UPWORK-FORM.md    ← field-by-field fill-in guide (start here)
├─ video/            ← 48-second demo film, 720p and 1080p
├─ slides/           ← 10 portfolio images (1600×1200 @2x)
├─ screenshots/      ← 16 individual app screens (1179×2556, iPhone @3x)
├─ 01-portfolio-listing.md   ← paste straight into the Upwork "Project" form
├─ 02-short-copy.md          ← title, taglines, skills/tags, character-limited variants
├─ 03-case-study.md          ← long-form case study (own site / PDF / LinkedIn)
├─ 04-tech-stack.md          ← stack with the reasoning behind each choice
├─ 05-feature-list.md        ← complete feature inventory
├─ 06-image-captions.md      ← one caption per uploaded image
└─ _render/                  ← generator source (see "Regenerating" below)
```

## The video

`video/multivault-demo-720p.mp4` (13 MB) and `-1080p.mp4` (20 MB) are the same 48-second
film: 17 beats covering onboarding, app lock, the vault in both themes, quick switch,
search, spaces, the create flow, the isolated runtime, deletion disclosure, Security
Center, activity, devices and plans, closing on the stack. No audio — portfolio video
autoplays muted, so every point is on screen as text.

It is encoded natively with AVFoundation (`_render/encode.swift`), so no ffmpeg or other
tooling is required. Each scene renders as three layers — background plus device, a
transparent caption layer, and a static wordmark — which is what lets the device dissolve
slowly while the headline swaps cleanly instead of double-exposing.

## Which images to upload

Upwork shows the **first image as the cover**, cropped roughly 4:3 — every slide is
already 4:3, so nothing gets cut. Upload `slides/` in numeric order:

| # | File | Use |
|---|------|-----|
| 1 | `01-cover.png` | Cover — headline, stack, key numbers |
| 2 | `02-the-vault.png` | Dashboard, grid + list |
| 3 | `03-organise-and-switch.png` | Quick switch, search, spaces |
| 4 | `04-create-flow.png` | Create-instance flow |
| 5 | `05-security.png` | Security Center + app lock |
| 6 | `06-isolated-runtime.png` | Session isolation + destructive-action UX |
| 7 | `07-account-control.png` | Activity, devices, subscription |
| 8 | `08-design-system.png` | Design tokens and primitives |
| 9 | `09-architecture.png` | System architecture + mutation lifecycle |
| 10 | `10-scope.png` | Scope delivered |

`screenshots/` holds the raw device screens if you want to swap one in, build a
different slide, or post a single screen to Dribbble/LinkedIn.

## About the images

These are **pixel-accurate renders of the app's own UI**, not emulator captures. Every
colour, type size, spacing value, radius, icon path and string is read straight out of
`mobile/src/design-system` and the feature screens, and the demo content mirrors
`backend/prisma/seed.ts`. The backend needs Postgres + Redis (Docker isn't installed on
this machine), so live captures would have shown empty states rather than a populated
vault.

If you later run the app against a seeded backend, drop real captures into
`screenshots/` using the same filenames and re-run the slide render — the slides will
pick them up unchanged.

## One thing worth fixing in the app

`mobile/src/design-system/icons/Icon.tsx` computes stroke width as
`max(1.4, (2 * size) / 24)`. That scales the stroke **up** with icon size — a 96px icon
gets an ~8-unit stroke, which renders as a heavy blob, the opposite of the comment
above it ("keep the visual stroke weight constant across sizes"). These renders use a
near-constant optical weight instead. Worth correcting in the app before you demo it
live.

## Regenerating

```bash
cd upwork
node _render/build.mjs      # writes HTML into _render/out/

CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

# screens — 1179×2556
for f in _render/out/[0-9]*.html; do n=$(basename "$f" .html); \
  "$CHROME" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=3 \
  --window-size=393,852 --screenshot="screenshots/$n.png" "file://$PWD/$f"; done

# slides — 2400×1800
for f in _render/out/slide-*.html; do n=$(basename "$f" .html); n=${n#slide-}; \
  "$CHROME" --headless --disable-gpu --hide-scrollbars --allow-file-access-from-files \
  --force-device-scale-factor=1.5 --window-size=1600,1200 --screenshot="slides/$n.png" \
  "file://$PWD/$f"; done
```

To rebuild the video:

```bash
node _render/build-video.mjs        # 17 scenes × 2 layers + the wordmark → _render/out/

CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
for f in _render/out/v[0-9]*-bg.html _render/out/brand.html _render/out/v[0-9]*-tx.html; do
  n=$(basename "$f" .html)
  case "$n" in *-bg) alpha="" ;; *) alpha="--default-background-color=00000000" ;; esac
  "$CHROME" --headless --disable-gpu --hide-scrollbars --allow-file-access-from-files \
    $alpha --force-device-scale-factor=1 --window-size=1920,1080 \
    --screenshot="_render/frames/$n.png" "file://$PWD/$f"
done

xcrun swiftc -O -swift-version 5 -o _render/encode _render/encode.swift
./_render/encode _render/frames _render/out/timing.json video/multivault-demo-1080p.mp4 1920 1080 5
./_render/encode _render/frames _render/out/timing.json video/multivault-demo-720p.mp4 1280 720 2.5
```

Scene copy and per-scene durations live in `_render/video.mjs`; the cross-fade length is
the `xfade` value in `_render/build-video.mjs`.

`_render/lib.mjs` holds the design tokens and icon set, `screens.mjs` the 16 app
screens, `slides.mjs` + `slides-content.mjs` the 10 portfolio slides.
