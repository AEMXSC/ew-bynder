# Hosting & DA Registration Guide

How to host an Experience Workspace extension and register it in a Document Authoring (DA) site.

## 1. Library Plugins vs. Fullscreen Apps

Experience Workspace supports two micro-frontend surfaces built on the same `DA_SDK`:

### Right-rail library plugins (`library` sheet)

For tools that live beside the document editor (`actions.sendHTML`, `makeDraggable`, `subscribeLiveDocument`).

1. Open DA Config for your site: `https://da.live/config#/<org>/<site>/` (or `https://da.live/config#/<org>/` for org-wide).
2. Ensure there is a **`library`** sheet with these columns:

| title | path | icon | experience |
| --- | --- | --- | --- |
| My Extension | `https://<host>/tools/extension/extension.html` | `https://<host>/tools/extension/icon.svg` | *(leave blank)* |

- `title`: Label shown in the Experience Workspace rail / plugin switcher.
- `path`: Full HTTPS URL to your extension HTML entry point.
- `icon`: Optional 20×20 SVG icon URL (`icon.svg` using `currentColor`).
- `experience`: Leave blank for the default Experience Workspace right-rail side panel. Other options are `dialog`, `fullsize-dialog`, `window`, or `inline`.

### Fullscreen apps (`apps` sheet)

For standalone full-page experiences mounted under `https://da.live/app/{org}/{site}/tools/<name>` (note how Experience Workspace drops the `.html` suffix in the app URL even though `/tools/<name>.html` lives in your repo).

1. Add an **`apps`** sheet in `https://da.live/config#/<org>/<site>/` with columns `title`, `description`, `image`, `path`, and optional `ref` (so users see an app card at the top of `https://da.live/apps#/<org>/<site>`).
2. Or visit directly at `https://da.live/app/{org}/{site}/tools/<name>`.

> Back up existing DA config JSON before scripted edits, and verify on a throwaway site first.

## 2. Hosting Options

### Option A: AEM Code Sync (`*.aem.live`)

Best when your repository is already connected to the AEM Code Sync GitHub App:

- URL pattern: `https://<branch>--<repo>--<org>.aem.live/tools/<name>/<name>.html`
- `.hlxignore` excludes `test/`, `scripts/`, `docs/`, `skills/`, `package*.json`, and `AGENTS.md` from CDN sync.
- **Gotcha:** AEM Code Sync deploys **per-push deltas only**. If a repository was connected to Code Sync *after* commits already existed, existing files return `404` until a commit/push touches them (or you run `POST https://admin.hlx.page/code/{org}/{repo}/{branch}/*` if authorized).

### Option B: GitHub Pages (`<org>.github.io/<repo>`)

Zero-setup fallback when Code Sync isn't enabled on an org or fork:

- Enable GitHub Pages (root of `main` or feature branch).
- URL pattern: `https://<org>.github.io/<repo>/tools/<name>/<name>.html`
- Relative imports (`./extension.js`, `./extension.css`, `./img/icons/...`) work identically on GitHub Pages without path rewriting.

### Option C: Local Development (`node scripts/serve.mjs`, `aem up`, and `?ref=local`)

1. Start the bundled zero-dependency server (`node scripts/serve.mjs` or `npm run dev`), or `aem up` (`npm install -g @adobe/aem-cli`):
   - **Standalone preview (no DA login):** `http://localhost:3000/tools/extension/extension.html?demo=1`
   - **Live inside Experience Workspace against local code:** pass `?ref=local` on your EW / app URL in Chrome or Edge (EW points the micro-frontend iframe at `http://localhost:3000` instead of `aem.live`; Safari blocks `http://localhost` inside an `https://da.live` iframe).
   - **Test a feature branch before merging:** pass `?ref=<branch-name>`.

> **Browser troubleshooting tip:** Disable header-modifying browser extensions and Grammarly while developing or debugging Experience Workspace plugins (they can interfere with iframe headers, editor state, or CSP).

## 3. Live Smoke Test on a Throwaway Site

Before announcing an extension to customer demos:

1. Register the URL in a **throwaway** DA site (`aemxsc/<throwaway-site>`).
2. Open `https://da.live/canvas#/<org>/<throwaway-site>/index`.
3. Open your extension in the right rail and check Chrome DevTools Console:
   - Zero CSP violations, zero 404 icon requests, zero unhandled rejections.
   - Dark mode and narrow 360px width remain crisp and unclipped.
   - `daFetch` reads/lists the current site cleanly.
   - Any drag/drop, `sendHTML`, `openComparison`, or `setPrompt` flows behave as expected and restore cleanly.
4. Remove temporary test pages/config changes if needed once verified.

## Official Adobe Docs

- [Developing apps & plugins (aem.live)](https://www.aem.live/docs/ew/developing/apps-plugins)
- [Extending Edge Delivery Services with micro-frontends (aem.live)](https://www.aem.live/docs/ew/developing/micro-frontends)
- [Build Smarter Workflows with Experience Workspace (Adobe Developers Live 2026)](https://adobelabs.dev/events/dev-live26/experience-workspace/)
