# PixelShrink Social Media & Launch Kit

Ready-to-post copy tailored to each platform. All claims match the live site and omit fabricated metrics or hype. Zero em dashes.

## Visual assets

- Homepage (1200x630): `../og-image.png`
- Format reference (1200x630): `../og-formats.png`
- Comparison page (1200x630): `../og-compare.png`
- Compression guide (1200x630): `../og-guide.png`
- FAQ page (1200x630): `../og-faq.png`
- Square feed / carousel cover (1080x1080): `./og-square.png`
- App icon (512x512): `../icon-512.png`

## X / Twitter

### Single post
```text
Built PixelShrink: a free, local-first image compressor that never uploads your files.

- JPEG, PNG, WebP, GIF input
- Zero accounts, tracking, or 5 MB caps
- Batch ZIP export + live split compare
- CSP locked to connect-src 'none'
- MIT open source, works offline

Try it (includes a 1-click sample): https://compress-image.uk/
```

### 3-post thread
1. ```text
   Most "free" image compressors make you upload client drafts, screenshots, or ID scans to someone else's server (and cap you at 5 MB / 20 files).

   I rebuilt PixelShrink so everything stays strictly in your browser tab: https://compress-image.uk/
   ```
2. ```text
   How it works:
   - Reads files via File API + Canvas (0 bytes sent)
   - Enforces connect-src 'none' in CSP
   - Keeps original bytes automatically if re-encoding gets larger
   - Disables the quality slider for lossless PNG so controls stay honest
   - Exports a client-side ZIP with zero external dependencies
   ```
3. ```text
   Not every job fits Canvas encoders, so there's also an honest comparison vs. TinyPNG, Squoosh, and CLI tools:
   https://compress-image.uk/compare.html

   And a full JPEG / PNG / WebP / GIF reference:
   https://compress-image.uk/formats.html

   Source (MIT): https://github.com/sandeshwar/image-compressor
   ```

## Bluesky / Mastodon

```text
PixelShrink is a free, MIT-licensed browser image compressor with zero uploads (CSP: connect-src 'none').

Drop JPEG, PNG, WebP, or GIF batches, compare results with a live split slider, and export a single ZIP locally. Works offline after first load.

https://compress-image.uk/
Source: https://github.com/sandeshwar/image-compressor
```

## LinkedIn

```text
We routinely upload product screenshots, client mockups, and internal assets to random "free image compressor" sites without thinking about where those bytes go.

I rebuilt PixelShrink (https://compress-image.uk/) as a local-first alternative that runs entirely inside your browser tab:

- 0 bytes uploaded (strict CSP with connect-src 'none')
- No accounts, no tracking, no 5 MB file limit, no ads
- Batch queue with live Split / Side-by-side preview and ZIP export
- Smart keep-original guard when re-encoding would grow the file
- Works offline after the first load and is MIT open source

Honest trade-off: it uses your browser's Canvas encoder rather than specialized server optimizers like MozJPEG, OxiPNG, or AVIF. If you want to see when TinyPNG, Squoosh, or CLI tools are the better pick, I put together a side-by-side breakdown here:
https://compress-image.uk/compare.html
```

## Hacker News (Show HN)

**Title:** `Show HN: PixelShrink – Local-first browser image compressor (0 uploads, MIT)`
*(Note: replace the en dash with a colon or hyphen if preferred: `Show HN: PixelShrink: Local-first browser image compressor (0 uploads, MIT)`.)*

**URL:** `https://compress-image.uk/`

**Opening comment:**
```text
Hi HN, I built PixelShrink, a small static web app for batch image compression that runs entirely in the browser using the File API and Canvas.

Key details:
- Document CSP sets connect-src 'none' (no upload endpoint, analytics, ads, cookies, or localStorage).
- Zero runtime dependencies beyond a self-hosted Motion 15 build for UI transitions; ZIP archiving (store + CRC32) is written in ~80 lines of plain JS.
- Accepts JPEG, PNG, WebP, and GIF (first frame -> still PNG). Outputs JPEG, PNG, or WebP.
- Keeps original bytes if no resize or format change was requested and re-encoding would be larger.
- Interactive split and side-by-side before/after preview + one-click locally synthesized sample image.

Honest limits: browser Canvas encoders aren't as tight as MozJPEG, OxiPNG, or AVIF, animated GIFs become still PNGs, and images above 16,384 px / 64 MP scale down to stay inside Canvas bounds. Squoosh is still better for tuning a single image with WASM codecs; PixelShrink targets fast private batch ZIP workflows.

Source (MIT): https://github.com/sandeshwar/image-compressor
```

## Reddit (`r/webdev`, `r/privacy`, `r/opensource`)

**Title:** `I built a free, open-source image compressor that never uploads files (CSP: connect-src 'none', batch ZIP, split preview)`

**Body:**
```text
I wanted a fast way to shrink batches of screenshots and web photos without sending them to a server or hitting a 5 MB / 20-file cap.

Link: https://compress-image.uk/
Repo (MIT): https://github.com/sandeshwar/image-compressor

What it does:
- Runs strictly locally via File API and HTML Canvas (no accounts, cookies, analytics, or localStorage)
- Supports JPEG, PNG, WebP, and GIF input (GIF outputs first frame as PNG)
- Batch queue with inline savings meters, stale-settings detection, cancelable progress, and client-side ZIP download
- Split and side-by-side before/after comparison over a transparency checkerboard
- Works offline after the first load via a service worker

Trade-offs (being upfront):
- Uses browser Canvas encoders rather than MozJPEG / OxiPNG / AVIF
- Keeps the original bytes if re-encoding would make an unresized, same-format image larger
- Canvas caps are 16,384 px per side and 64 MP total area

Feedback and bug reports are very welcome.
```

## Product Hunt

- **Tagline (<= 60 chars):** `Compress images locally with zero uploads or file limits`
- **Description:** `PixelShrink is a free, MIT-licensed browser image compressor that runs entirely on your device (connect-src 'none'). Drop batches of JPEG, PNG, WebP, or GIF files, preview changes with a live split slider, keep originals automatically if re-encoding grows them, and download a single ZIP offline.`
- **Topics:** `Privacy`, `Open Source`, `Web Development`, `Design Tools`, `Productivity`

## Post-deploy share preview validator checklist

After deploying to `https://compress-image.uk/`, test each URL (and purge stale caches if re-sharing):
- X / Twitter Card check (compose a draft post or use TweetDeck/Typefully preview)
- LinkedIn Post Inspector (`linkedin.com/post-inspector/`)
- Facebook Sharing Debugger (`developers.facebook.com/tools/debug/`)
- Open Graph preview check (`opengraph.xyz` or Discord/Slack test channel)
- Verify each distinct card loads:
  - `/` -> `og-image.png`
  - `/formats.html` -> `og-formats.png`
  - `/compare.html` -> `og-compare.png`
  - `/guide.html` -> `og-guide.png`
  - `/faq.html` -> `og-faq.png`
