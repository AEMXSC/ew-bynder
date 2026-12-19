# Bynder assets for Experience Workspace

A side panel for [Adobe Experience Workspace](https://www.aem.live/docs/ew/developing/apps-plugins)
that lets authors find approved assets in their [Bynder](https://www.bynder.com) portal and place
them on the page they are editing, without leaving the editor.

![A resort page open in Experience Workspace with the Bynder assets panel: the author has just placed the sunrise yoga photo under its heading, and the asset grid shows more approved photos](docs/img/workspace-browse.jpg)

Built by Adobe on the Experience Workspace extension SDK. Bynder is the system it connects to: this
is not a Bynder product.

## Why use it

Brand teams keep their approved photography in Bynder, with rights, usage notes and crops. Authors
building pages in Experience Workspace end up downloading files, re-uploading them to the site and
guessing at alt text, and the link back to the approved original is lost on the way.

The panel brings the Bynder library into the editor. Authors search the same approved assets, see
rights warnings before they use one, and place it with a crop and alt text in one step. Bynder stays
the system of record: the panel only reads from it.

## How an author uses it

1. **Connect once.** In **Settings**, enter the portal host (for example `brand.bynder.com`) and a
   permanent token, then **Save and test**. A status light shows *Connected*, *Invalid token* or
   *Portal unreachable*. **Disconnect** removes both from the browser.
2. **Find an asset.** Search by keyword, pick **Images**, **Videos** or **All**, and filter by tags.
   Results load in pages; **Load more** fetches the next one.
3. **Check it before using it.** Select a result for a larger preview, description, tags, size and
   type. Assets marked *limited rights* in Bynder show
   *Limited rights: check usage before publishing*. Placing them is still allowed, and the warning is
   repeated when you do.

   ![The panel beside the dining section of the page, showing a rooftop restaurant photo with a limited-rights warning](docs/img/workspace-details.jpg)
4. **Set alt text and crop.** Alt text starts from the Bynder description and can be edited, or
   turned off with **Decorative image**. The crop preset sets the delivered size: **Original**,
   **16:9 hero** (1920 × 1080), **4:3 card** (1200 × 900) or **1:1** (1080 × 1080).
5. **Place it.**
   - **Insert** puts the image at the cursor.
   - **Replace selected image** swaps the image the cursor is on. In a block with several images,
     the panel asks which one.
   - **Drag** a result or the preview onto the page.

Videos are placed as their poster image.

## Structured content record mode

In the SC Editor, the panel switches to record mode when the host advertises `liveData: 1`
and `setValue: 1` and both SDK actions exist. Page mode is unchanged on canvas.
It reads the record schema using the author's SDK context and token, including shared image
references on `headless.adobe.net`, and discovers editable asset fields (`{ src, alt? }`)
or string image URL fields with sibling alt text. Arrays are not supported.
Helix 6 sites keep the schema at `.da/forms/schemas/<schemaName>.json`. Helix 5 sites keep
it as `<schemaName>.html` with the JSON in a code block and the fields at the top level; the
panel reads that file when the `.json` one returns 404.

Select an image field in the editor, or choose its schema title in the panel when there are
several. The details view shows the target and its current image. Search, rights warnings,
crop and alt text work as on pages; **Place** writes the asset or the URL and alt fields as
unsaved edits, then focuses the field. Save the record normally in the editor.
The panel never saves, previews, publishes or uploads an asset.

Each write includes the last observed value as `expected`. If the author edited a field,
the panel shows the current and proposed values and offers **Overwrite** or **Keep current**.
URL and alt text are separate writes: an alt conflict can leave the URL changed, which the
panel reports. A timeout is never retried automatically.

Add a row to the site's **sc-library** sheet (separate from canvas's `library`):

| title | path | experience | schemas |
|---|---|---|---|
| Bynder assets | `https://main--ew-bynder--aemxsc.aem.page/tools/bynder/bynder.html` | | |

Empty `experience` opens a tools panel; empty `schemas` offers it for every schema.
The panel allows framing by `https://da.live`. The host extension contract is currently on
the `sclive` branches of [da-live](https://github.com/adobe/da-live/pull/1910) and
[da-nx](https://github.com/adobe/da-nx/pull/1174).
The new SDK actions must also be deployed to `https://da.live/nx/utils/sdk.js` before
record mode can run with the default SDK. The deployed SDK did not expose these actions
when checked on December 18, 2026. Until it does, add `?nx=sclive` to the panel URL in the
`sc-library` row; the panel then loads the SDK from the da-nx `sclive` branch, like the
editor's own Kiosk Preview extension. The CSP allows only that branch host.

## Try it without an account

[Open the demo](https://main--ew-bynder--aemxsc.aem.page/tools/bynder/bynder.html?demo=1): twelve
sample resort assets, no Bynder portal, no token, no Experience Workspace sign-in. Add `?demo=1` to
the library `path` to try it inside Workspace the same way; Insert and Drag still place the sample
images on the page.

<img src="docs/img/panel.jpg" alt="The panel in demo mode: a grid of resort photos, two marked limited rights" width="380"> <img src="docs/img/place.jpg" alt="Asset details with the 16:9 hero crop, editable alt text and Insert" width="380">

The sample photos were generated for this repository and show fictional places
([credits](tools/bynder/demo/CREDITS.md)).

## Before you start

- **An Experience Workspace site** (a DA site with Experience Workspace enabled).
- **A Bynder portal and a permanent token** for each author, with read access to the assets they
  should use. A Bynder admin creates permanent tokens in the portal's settings.
- **Phase 0 checks** (below) done once against your portal.

## Add it to a site

1. Open the site config: `https://da.live/config#/{org}/{site}/`.
2. In the `library` sheet (add a tab called `library` if there is none), add a row:

   | title | path | icon |
   |---|---|---|
   | Bynder assets | `https://main--ew-bynder--aemxsc.aem.page/tools/bynder/bynder.html` | `https://main--ew-bynder--aemxsc.aem.page/tools/bynder/icon.svg` |

   Leave `ref`, `experience` and `format` empty.
3. Save the config.
4. Open a page in Workspace and choose **Bynder assets** in the **Panels** menu under Extensions.
5. Each author connects their portal once in **Settings**.

### A portal on its own domain

The panel's Content Security Policy allows `*.bynder.com` and `*.getbynder.com`. A portal on its own
domain (for example `assets.example.com`) is blocked until you add it; the Settings tab warns when
you enter one.

1. In [tools/bynder/bynder.html](tools/bynder/bynder.html), add `https://assets.example.com` to both
   `connect-src` and `img-src`. If thumbnails come from another host (a CDN), add it to `img-src`
   too. Leave the import map line unchanged so its hash still matches.
2. Run `npm test`; the CSP test checks the import map hash.
3. Deploy your copy (see below) and save the portal in Settings again.

### Run your own copy

The row above loads the code from this repository. To review updates first, or to add a custom portal
domain:

1. Fork this repository.
2. Install [AEM Code Sync](https://github.com/apps/aem-code-sync/installations/new) on the fork. If
   your org uses the aem.live configuration service, also create a site config for the repo,
   otherwise `aem.page` answers 404.
3. Use `https://main--{repo}--{owner}.aem.page/tools/bynder/bynder.html` (and `icon.svg`) in the
   library row.

There is no build step and there are no runtime dependencies.

## What goes on the page

One `<img>` whose `src` is a Bynder Dynamic Asset Transformation (DAT) URL, with the alt text, the
preset's size, and the Bynder asset ID in `title` so the image can be traced back:

```html
<img src="https://brand.bynder.com/transform/{id}/{name}?io=transform:fill,width:1920,height:1080"
     alt="A guest holding a yoga pose on the sand as the sun rises over a calm sea"
     width="1920" height="1080" title="Bynder asset {id}">
```

The URL starts from the asset's `transformBaseUrl` when Bynder sends one, otherwise
`https://{portal}/transform/{id}/{name}`. Every value is HTML-escaped.

## What data goes where

- **The portal host and token** stay in the author's browser, in local storage of the panel's web
  address (`ew-bynder:` keys). The token is sent only to the portal host the author entered, never to
  Adobe and never into the site config. **Disconnect** removes both.
- **Bynder gets** search requests (keyword, type, tags, page) with the author's token. The panel
  never uploads to Bynder or edits its metadata.
- **The page gets** the `<img>` above. Nothing else is written.
- **The panel page** has a strict Content Security Policy: scripts and styles only from its own site
  and `da.live`, and Bynder allowed only in `connect-src` and `img-src`. The UI is built from DOM
  nodes and text, never `innerHTML` with remote data.

## Phase 0: open

These checks need a real portal and token and haven't been run yet. Everything above is built and
tested against demo mode and a stubbed `fetch`.

1. **CORS.** Does `GET https://{portal}/api/v4/media/?limit=1` with the token succeed from a page on
   `http://localhost:3000` and from `https://*.aem.page`? If the browser blocks it, stop: a proxy is a
   separate decision.
2. **What a published page serves.** On a throwaway site, place a Bynder transform URL, preview, and
   check the delivered HTML: does the image still point to Bynder, or was it copied into the site's
   media (`./media_…`)?
3. **Token prefix.** The panel sends `Authorization: Bearer <token>`. Bynder's docs don't state the
   prefix for permanent tokens; confirm it and update this section.

## Limits

- Permanent tokens only. OAuth 2.0 login is not in v1.
- Read-only: no uploads to Bynder, no metadata edits.
- Videos are placed as a poster image, not an embed.
- No image arrays or drag and drop into record fields.
- A timed-out insert is reported, never retried: Workspace may still have applied it.

## Roadmap

- **OAuth login** (`offline asset:read`), so authors sign in with Bynder instead of pasting a token.
- **Bynder's Universal Compact View** as an alternative picker, if a customer prefers Bynder's own
  login and UI (it needs a third-party script in the panel's CSP).
- **Video embeds** beyond a poster image.

## Develop

```sh
npm ci
npm test        # node --test: DAT URLs, escaping, rights, CSP hash, icons, demo data, API client
npm run lint    # ESLint and Stylelint
npm run dev     # http://localhost:3000/tools/bynder/bynder.html?demo=1
```

To load your local copy inside Workspace, use
`http://localhost:3000/tools/bynder/bynder.html?demo=1` as the library `path`.

| File | What it does |
|---|---|
| [tools/bynder/bynder.html](tools/bynder/bynder.html) | CSP, import map, Spectrum 2 CSS, entry module |
| [tools/bynder/bynder.js](tools/bynder/bynder.js) | Waits for the Workspace SDK, switches to demo data with `?demo=1` |
| [tools/bynder/panel.js](tools/bynder/panel.js) | State, search, connect, insert / replace / drag |
| [tools/bynder/views.js](tools/bynder/views.js) | Browse, asset details and Settings views |
| [tools/bynder/model.js](tools/bynder/model.js) | Portal validation, search and DAT URLs, `<img>` HTML, rights (pure, tested) |
| [tools/bynder/api.js](tools/bynder/api.js) | Bynder REST client (`fetch` only) |
| [tools/bynder/replace.js](tools/bynder/replace.js) | Replace-in-block guard, from ew-image-studio |
| [tools/bynder/demo-adapter.js](tools/bynder/demo-adapter.js) | Twelve sample assets for `?demo=1` |
| [marketplace/row.json](marketplace/row.json) | Marketplace listing |

## License

Apache 2.0. See [LICENSE](LICENSE).
