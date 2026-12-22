# PixelShrink

A local-first image compressor that runs entirely in the browser. No uploads, no accounts, no analytics, no ads, and no artificial file limits.

**Live site:** [compress-image.uk](https://compress-image.uk)

## What it does

- Accepts JPEG, PNG, WebP, and GIF input (outputs JPEG, PNG, or WebP).
- Compresses with adjustable quality presets (`Low 60%`, `Balanced 80%`, `High 92%`), automatic lossless PNG slider disable, resizing, and output format controls.
- Processes files on the device with the File API and Canvas, including a one-click locally synthesized sample image demo.
- Supports drag and drop, file browsing, and clipboard paste.
- Shows per-file status, resized dimensions, inline savings meters, stale-settings detection (`Re-compress`), and clear errors.
- Downloads individual images or a zero-dependency client-side ZIP of all results.
- Includes an interactive preview dialog with **Split**, **Side by side**, and **Result** views over a transparency checkerboard, cancelable progress, and keyboard-friendly controls.
- Pairs inline SVG icons with visible text labels for actions, settings, statuses, and row controls.
- Ships with an architectural light/dark **Darkroom Press** UI, a Carbon + Orange Shrink Frame brand mark, an in-session theme switcher (`theme.js` with no cookies or storage), and locally self-hosted Motion 15 UI transitions (`vendor/motion.js` + `motion-ui.js`) that honor `prefers-reduced-motion`.
- Installable Progressive Web App (PWA): works offline after the first visit via a same-origin service worker (`cache-first` for versioned assets, `network-first` for HTML with query-insensitive offline fallback), shows an in-app **Install app** button when supported, prompts gracefully before reloading on updates, displays live **Local / Offline ready** status, provides desktop & mobile install screenshots, quick-launch shortcuts, and OS **Open with PixelShrink** support (`file_handlers` / `launchQueue` for JPEG, PNG, WebP, and GIF without caching user images).
- Makes zero third-party network requests: no fonts, icons, scripts, or analytics from external CDNs.
- Includes dedicated reference pages: [formats.html](formats.html), [compare.html](compare.html), [guide.html](guide.html), [faq.html](faq.html), and [privacy.html](privacy.html).

If re-encoding would make a file larger and no resize or format change was requested, PixelShrink keeps the original bytes and labels the row **original kept**.

## Why it is built this way

The app is a static page. Image data never leaves the browser because there is no upload endpoint, no server-side processing, and no analytics or advertising code. The page has a strict Content Security Policy, uses no inline executable JavaScript or inline styles (the only inline script block is non-executable JSON-LD metadata), and contains no externally hosted resources.

The interface is intentionally flat: system fonts, solid surfaces, zero CSS gradients, a signal vermilion primary accent, emerald safe/local indicators (including the **Zero-Upload Architecture** card and `LOCAL` status pill), and semantic warning/error colors. Icons are inline SVG, paired with visible text where space allows; icon-only controls keep accessible names. Motion 15.0.3 (MIT) is vendored locally in `vendor/motion.js` for UI transitions only, with no external CDN requests and full `prefers-reduced-motion` support. This keeps the page small, self-contained, and focused on the tool.

Files that are not supported are skipped instead of silently disappearing: the queue shows a visible notice naming them. Files that cannot be decoded get their own failed row and do not stop the rest of the batch.

## Search, social, and AI discovery

The site is built for conventional search, answer engines, and generative engines without adding third-party tracking:

- Unique titles, descriptions, canonicals, `en-GB` hreflang links, Open Graph tags, Twitter cards (`twitter:domain`, `twitter:url`, `summary_large_image`), and custom `1200x630` social share cards per page (`og-image.png`, `og-formats.png`, `og-compare.png`, `og-guide.png`, `og-faq.png`, plus `social/og-square.png`).
- An answer-first homepage with a compact FAQ CTA, plus dedicated [formats.html](formats.html), [compare.html](compare.html) (honest comparison vs. TinyPNG, Squoosh, and CLI tools), [guide.html](guide.html), and [faq.html](faq.html) pages.
- A JSON-LD `@graph` with `Organization`, `WebSite`, `ImageObject`, `WebPage` (`speakable`), `WebApplication`, `HowTo`, `FAQPage`, `TechArticle`, and `BreadcrumbList` nodes. There are no fabricated ratings or reviews.
- [llms.txt](llms.txt) and [llms-full.txt](llms-full.txt) with concise and full technical facts, Canvas bounds, honest limitations, comparisons, citations, and canonical links for language models.
- `robots.txt` allowing major search and AI crawlers and pointing to `sitemap.xml`, `llms.txt`, and `llms-full.txt`.
- Image-annotated `sitemap.xml` covering all 6 indexable pages (`index.html`, `formats.html`, `compare.html`, `guide.html`, `faq.html`, and `privacy.html`).
- Answer-engine audit prompts and social launch assets in `aeo/` and `social/`.

The AI crawler allowances are deliberate. If you want to restrict AI training or citation, change the specific `User-agent` groups in `robots.txt`; the rest of the site does not depend on them.

## Run locally

The app uses ES modules and a service worker, so serve it over HTTP rather than opening the files directly.

```sh
python3 -m http.server 8080
# open http://localhost:8080
```

Or:

```sh
npm run serve
```

## Tests

The test suite uses Node's built-in test runner and has no dependencies.

```sh
npm test
```

This runs syntax checks and the unit/site tests in `test/`. CI runs the same command on every push and pull request.

## Deployment

The production site is a static GitHub Pages deployment with a custom domain (`CNAME`).

1. Push `main` to the repository.
2. In GitHub Pages settings, deploy from the `main` branch at the repository root.
3. Enable **Enforce HTTPS** in GitHub Pages.
4. Optionally add a Cloudflare rule to redirect `www` to the apex domain.

The repository includes a defensive client-side HTTP-to-HTTPS upgrade in `secure.js`, but server/CDN enforcement is the correct fix and should stay enabled.

### Security headers

GitHub Pages does not allow custom response headers. The page-level CSP in each HTML file still applies. Production traffic already passes through Cloudflare, so apply the equivalent HSTS, CSP, frame-protection, and cross-origin headers with Cloudflare Transform Rules. Alternatively, deploy on Cloudflare Pages or Netlify, both of which can honor the included `_headers` file.

`_headers` is written for hosts that support that format. It is ignored by GitHub Pages.

## Project layout

```text
index.html          Compressor page (split hero, live demo, workspace, pipeline, bento)
formats.html        JPEG vs. PNG vs. WebP vs. GIF reference and limits
compare.html        Honest comparison vs. TinyPNG, Squoosh, and CLI tools
guide.html          Image compression guide (SEO/GEO/AEO content)
faq.html            Dedicated frequently asked questions page
privacy.html        Privacy policy
404.html            Custom not-found page
llms.txt            Concise LLM-facing facts and canonical links
llms-full.txt       Complete technical reference for answer engines
robots.txt          Search and AI crawler policy; sitemap and llms links
sitemap.xml         Image-annotated sitemap for all 6 indexable pages
styles.css          Flat Darkroom Press responsive design system
script.js           UI state, file handling, compression flow, preview modal
lib.js              Pure helpers: sizing, filenames, CRC32, ZIP writer
theme.js            In-session light/dark theme toggle (zero storage)
motion-ui.js        Motion 15 transitions, reveals, scrubber, and counters
vendor/             Self-hosted Motion 15.0.3 UMD bundle and MIT license
register-sw.js      Service worker registration
secure.js           Defensive HTTP -> HTTPS upgrade
sw.js               Offline app-shell cache
manifest.json       Web app manifest (shortcuts, file_handlers, screenshots)
screenshots/        Desktop (1280x720) and mobile (390x844) PWA screenshots
og-*.png            Custom 1200x630 Open Graph / Twitter share cards
aeo/                OpenAEO brand profile and prompt starter kit
social/             1080x1080 social card and launch copy kit
test/               Node test runner unit and site-invariant tests
_headers            Optional security/caching headers
```

## Browser support

Current Chrome, Edge, Firefox, and Safari. The app uses ES modules, Canvas, `createImageBitmap` with an image-element fallback, `<dialog>` with a simple new-tab fallback, and an optional service worker. Older browsers may miss offline support or the preview dialog.

## Limitations

- The browser's memory and Canvas limits (`16,384 px` per side, `64 MP` total area) are the only file limits. Extremely large images are scaled down proportionally to fit; the result dimensions are shown in the queue.
- GIF and animated WebP input uses the first frame. GIFs are saved as PNG by default so the output is honest about being a still image.
- JPEG cannot store transparency, so transparent areas become white.
- If the browser cannot encode a requested output format, it may fall back to PNG; the UI displays the actual format written.
- Re-encoded images are produced by the browser's canvas encoder, which typically drops EXIF metadata. If the original is kept because it was already smaller, it stays byte-identical and may retain its metadata.
- There is no account, sync, history, or server-side storage.

## Privacy and security

See [privacy.html](privacy.html) and [SECURITY.md](SECURITY.md). In short: images stay local, the page makes no third-party requests, and the app stores nothing between visits. Hosting providers may process standard request logs as described in the privacy policy.

## License

MIT. See [LICENSE](LICENSE).
