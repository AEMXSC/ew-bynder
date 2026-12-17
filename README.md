# Bynder assets for Experience Workspace

A right-rail panel for [Adobe Experience Workspace](https://www.aem.live/docs/ew/developing/apps-plugins)
that lets authors find approved assets in their Bynder portal and place them on the page they are
editing, without leaving the editor.

Built by Adobe on the Experience Workspace extension SDK (`DA_SDK` + `nx2` Spectrum 2), from the
[ew-extension-starter](https://github.com/AEMXSC/ew-extension-starter) template. "Bynder" is only the
name of the system it connects to: this is not a Bynder product, and it uses no Bynder logo.

Bynder stays the asset system of record. The panel only reads from Bynder: it never uploads assets or
edits their metadata.

**Try it without a portal:**
[demo mode (`?demo=1`)](https://main--ew-bynder--aemxsc.aem.page/tools/bynder/bynder.html?demo=1) runs
with sample assets, no Bynder token and no Experience Workspace sign-in.

## How an author uses it

1. **Connect.** In **Settings**, enter the portal host (for example `brand.bynder.com`) and a permanent
   token, then **Save and test**. A status light shows *Connected*, *Invalid token* or
   *Portal unreachable*. **Disconnect** removes both from the browser.
2. **Browse.** Search by keyword, pick **Images**, **Videos** or **All**, and filter by tags
   (comma-separated). Results load 24 at a time; **Load more** fetches the next page. If Bynder rejects
   the token, the panel opens Settings.
3. **Check the asset.** Select a result to see a larger preview, its description, tags, dimensions and
   type. Assets marked *limited rights* in Bynder show
   *Limited rights: check usage before publishing*. Placing them is still allowed, and the warning is
   repeated when you do.
4. **Set alt text and crop.** Alt text starts from the Bynder description and can be edited, or turned
   off with **Decorative image** (`alt=""`). The crop preset picks the delivered size: **Original**,
   **16:9 hero** (1920 × 1080), **4:3 card** (1200 × 900) or **1:1** (1080 × 1080).
5. **Place it.**
   - **Insert** puts the image at the cursor.
   - **Replace selected image** swaps the image the cursor is on (hosts that support replace). In a
     block with several images, the panel asks which one.
   - **Drag** a result or the preview onto the page.

Videos are placed as their poster image; video embeds are not part of v1.

## What goes on the page

One `<img>` whose `src` is a Bynder Dynamic Asset Transformation (DAT) URL, with the alt text, the
preset's size, and the Bynder asset ID in `title` so the image can be traced back:

```html
<img src="https://brand.bynder.com/transform/{id}/{name}?io=transform:fill,width:1920,height:1080"
     alt="An oceanfront suite at golden hour" width="1920" height="1080" title="Bynder asset {id}">
```

The URL starts from the asset's `transformBaseUrl` when Bynder sends one, otherwise
`https://{portal}/transform/{id}/{name}`. Every value is HTML-escaped. Whether a published page keeps
pointing at Bynder or copies the image into the site's media is Phase 0 question 2, still open.

## Phase 0: OPEN

Phase 0 needs a real Bynder portal and token, which this build didn't have. Everything was built and
tested against demo mode. Before using it with a customer portal, answer and record here:

1. **CORS.** Does `GET https://{portal}/api/v4/media/?limit=1` with the token succeed from a page on
   `http://localhost:3000` and from `https://*.aem.page`? If the browser blocks it, stop: a proxy is a
   separate decision and not part of v1. *Status: OPEN.*
2. **What a published page serves.** On a throwaway site, insert an `<img>` whose `src` is a Bynder
   transform URL, preview the page and check the delivered HTML: does the image still point to Bynder,
   or was it copied into the site's media (`./media_…`)? *Status: OPEN.*

### Authentication: Bearer assumed, unverified

The panel sends the permanent token as `Authorization: Bearer <token>`. Bynder's docs don't state the
prefix for permanent tokens; `Bearer` is what the spec says to try first. Confirm it in Phase 0 and
update this section. OAuth 2.0 (`POST https://{portal}/v6/authentication/oauth2/token`, scope
`offline asset:read`) is out of scope for v1.

## Security

- The portal host and token are stored only in the browser's `localStorage` on the panel's own address
  (`ew-bynder:` keys), never in Experience Workspace or DA config sheets. The token is only sent to the
  portal host the author entered.
- Strict CSP in [bynder.html](./tools/bynder/bynder.html): `default-src 'none'`, the import map
  allowed by its SHA-256 hash, and Bynder allowed in `connect-src` and `img-src` only
  (`https://*.bynder.com https://*.getbynder.com`).
- The UI is built with DOM nodes and text, never `innerHTML` with remote data. Image URLs go through
  `safeUrl()`.
- A `sendHTML` that times out is reported and never retried: the host may still have applied it.

### Adding a custom portal domain to the CSP

A portal on its own domain (for example `assets.example.com`) is blocked by the CSP until you add it.
The Settings tab warns when you enter one.

1. In [tools/bynder/bynder.html](./tools/bynder/bynder.html), add `https://assets.example.com` to both
   `connect-src` and `img-src`. If thumbnails are served from another host (a CDN), add that host to
   `img-src` too. Leave the import map line unchanged so its hash still matches.
2. Run `npm test`. The CSP test checks that the import map hash still matches.
3. Deploy, then save the portal in Settings again.

## Alternative: Bynder's Universal Compact View

Bynder ships its own picker, the
[Universal Compact View](https://developers.bynder.com/universal-compact-view) (`BynderCompactView.open(...)`),
which handles login itself. v1 doesn't use it because it needs a third-party script in the panel's
strict CSP. It remains an option if a customer prefers Bynder's own login and picker UI.

## Register it in a site

Add a row to the site's DA `library` sheet (`https://da.live/config#/<org>/<site>/`):

| title | path | icon | experience |
| --- | --- | --- | --- |
| Bynder assets | `https://main--ew-bynder--aemxsc.aem.page/tools/bynder/bynder.html` | `https://main--ew-bynder--aemxsc.aem.page/tools/bynder/icon.svg` | *(blank)* |

See [docs/hosting-and-registration.md](./docs/hosting-and-registration.md) for hosting options and
smoke testing on a throwaway site.

## Develop

```bash
npm ci
npm test        # node --test: model, DAT URLs, escaping, rights, CSP hash, icons, API client
npm run lint    # ESLint + Stylelint
npm run dev     # http://localhost:3000/tools/bynder/bynder.html?demo=1
```

| Path | Purpose |
| --- | --- |
| [tools/bynder/bynder.html](./tools/bynder/bynder.html) | CSP, import map, `nx2` CSS, entry module |
| [tools/bynder/bynder.js](./tools/bynder/bynder.js) | Bootstrap: `setConfig({ codeBase })`, `DA_SDK` with timeout, demo switch |
| [tools/bynder/panel.js](./tools/bynder/panel.js) | State, tabs, render guard, search, connect, insert / replace / drag |
| [tools/bynder/views.js](./tools/bynder/views.js) | Browse, asset details and Settings views |
| [tools/bynder/model.js](./tools/bynder/model.js) | Pure helpers: portal validation, search and DAT URLs, `<img>` HTML, rights |
| [tools/bynder/api.js](./tools/bynder/api.js) | Bynder REST client (`fetch` only) |
| [tools/bynder/replace.js](./tools/bynder/replace.js) | Replace-in-block guard, from ew-image-studio |
| [tools/bynder/demo-adapter.js](./tools/bynder/demo-adapter.js), [demo/](./tools/bynder/demo/) | Twelve sample assets for `?demo=1` |
| [marketplace/row.json](./marketplace/row.json) | Marketplace listing |
| [test/](./test/) | `node --test` suites; the API tests use a stubbed `fetch`, no live calls |

The demo images are original SVG placeholders (see [CREDITS.md](./tools/bynder/demo/CREDITS.md)).
TODO: replace them with royalty-free photos that allow reuse, and list each source and licence.

## Not in v1

- Uploading to Bynder, editing Bynder metadata, OAuth login.
- A Bynder field in structured content records.
- Video embeds beyond a poster image.
- A server-side proxy.
