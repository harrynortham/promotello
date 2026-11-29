# Promotello brand assets (bold restyle)

Made 25 Nov 2026. Every letter in the SVGs is converted to outlines, so no font needs to be installed to use them.

## Colours

| Name | Hex |
|---|---|
| Ink | `#151412` |
| Paper | `#F4F0E6` |
| Lime (accent) | `#C8F53C` |

## logo/

`svg/` holds the masters; `png/` holds transparent exports (wordmarks 1600px wide, lockups 1200px, icons 1024px).

| File | Use |
|---|---|
| `promotello-wordmark-light` | Primary logo on light backgrounds (ink text, ringed lime dot) |
| `promotello-wordmark-dark` | Primary logo on dark backgrounds (paper text, lime dot) |
| `promotello-wordmark-ink` | One colour, dark. Use this on lime |
| `promotello-wordmark-paper` | One colour, light. For photos and dark print |
| `promotello-stacked-light` / `-dark` | Square spaces |
| `promotello-ticket` | Social posts, on light backgrounds |
| `promotello-sticker` | Social posts, on dark or photo backgrounds |
| `promotello-stamp-ink` / `-paper` | Window stickers and posters |
| `promotello-for-business-light` / `-dark` | /business pages only |
| `promotello-icon-dark` / `-lime` / `-round` | Rounded-tile and round icons |
| `promotello-mark-ink` / `-paper` | The "p." on its own, no background |

The ticket and sticker are drawn straight. Tilt them 3 to 5 degrees when you place them.

## website/ (Next.js App Router)

| File | Put it at |
|---|---|
| `icon.svg` | `app/icon.svg` |
| `favicon.ico` (16, 32, 48) | `app/favicon.ico` |
| `apple-icon.png` (180) | `app/apple-icon.png` |
| `opengraph-image.png` (1200 × 630) | `app/opengraph-image.png` |
| `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | `public/icons/`, listed in the web manifest |
| `favicon-32.png` | Spare, for anywhere that wants a PNG favicon |

Manifest entries:

```json
"icons": [
  { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
  { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
  { "src": "/icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
],
"theme_color": "#151412",
"background_color": "#151412"
```

## apps/

| File | Use |
|---|---|
| `app-icon-1024.png` | iOS App Store icon (square, no transparency; iOS rounds the corners) |
| `app-icon-1024-lime.png` | Alternative in lime |
| `play-store-icon-512.png` | Google Play listing |
| `android-adaptive-foreground-432.png` / `-1024.png` | Android adaptive icon foreground. Background colour `#151412` |

## social/

| File | Use |
|---|---|
| `instagram-profile-dark-1080.png` / `-lime-` | Profile picture. The "p." sits in the middle so the circular crop is safe |
| `instagram-post-1080x1350-dark` / `-lime` / `-paper` | Blank post backgrounds with the logo placed bottom left |
| `instagram-post-1080x1350-safe-area-guide.png` | Shows the safe area: 160px in from left and right, 170px from top and bottom |
| `instagram-story-1080x1920-dark` / `-lime` | Blank story backgrounds, logo clear of the top and bottom interface areas |
| `templates-svg/` | Editable SVG versions of the post and story backgrounds |

## site-files/ (drop straight into the promotello repo)

Laid out with the repo's own paths and file names, so each file replaces the one already there.

| File | What it is |
|---|---|
| `app/favicon.ico`, `public/favicon.svg` | Browser tab icon |
| `public/icons/favicon-16.png`, `-32`, `-48` | PNG favicons, rounded tile |
| `public/icons/app-icon-64.png` to `-1024` (8 sizes) | Square app icon, edge to edge |
| `public/icons/app-icon-maskable-192.png`, `-512` | Maskable icons, "p." inside the safe zone |
| `public/icons/apple-touch-icon.png` | 180px, no transparency |
| `public/icons/symbol-16.png` to `-1024` (8 sizes) | The "p." on its own, ink on transparent. Use on light backgrounds |
| `public/bimi/logo.svg` | Email sender logo, in the SVG Tiny PS profile BIMI needs |
| `public/brand/promotello-email-logo.png` | Email header logo, 360 x 95 |
| `public/brand/promotello-email-logo-stroke.png` | Same with a white outline, so it reads in dark-mode email |
| `public/brand/promotello-horizontal-primary.svg` and `.png`, `promotello-horizontal-white.svg` | Site header logos |

## Notes

- **Typeface:** Bricolage Grotesque ExtraBold (weight 800), SIL Open Font Licence 1.1, the same weight the site and the mockups use. An earlier pack (25 Nov, first version) used weight 700; replace any copies of it. Small labels are Inter SemiBold.
- **Trademark:** no search has been done on these marks.
- **Clear space:** keep at least the height of the dot's diameter × 2 clear around the wordmark.
- **Minimum size:** wordmark 80px wide on screen; below that use the "p." icon.
