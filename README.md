# Experience Workspace Extension Starter

Zero-build starter template and coding-agent guide for building **Adobe Experience Workspace (EW)** right-rail extensions that look and behave like native Engineering / GA panels (`DA_SDK` + `nx2` Spectrum 2).

## Visual Preview

| Browse (Light) | Browse + Toast (Dark) | Settings & SDK Capabilities |
| :---: | :---: | :---: |
| <img src="docs/screenshots/browse-light.png" alt="Starter extension Browse tab in Spectrum 2 light theme" width="260"> | <img src="docs/screenshots/browse-dark.png" alt="Starter extension Browse tab in Spectrum 2 dark theme with nx-toast notification" width="260"> | <img src="docs/screenshots/settings-light.png" alt="Starter extension Settings tab showing switches, local-only API key form, and SDK capabilities" width="260"> |

**[Try the live interactive demo (`?demo=1`)](https://aemxsc.github.io/ew-extension-starter/tools/extension/extension.html?demo=1)** — runs directly in your browser with zero DA login or setup.

## Point Your Coding Agent Here

Paste this into Claude Code, GitHub Copilot, Cursor, or Antigravity when starting a new extension or upgrading an existing one:

```text
Follow https://github.com/AEMXSC/ew-extension-starter (AGENTS.md and skills/ew-extension-builder/SKILL.md)
to build/upgrade this Experience Workspace right-rail extension using DA_SDK and nx2 Spectrum 2 components.
Keep it zero-build, strict CSP, standalone ?demo=1 capable, and verified with node --test and lint.
```

## Quickstart

1. Click **Use this template** on GitHub (or clone this repo) into a new repository.
2. Rename `tools/extension/` to `tools/<your-extension>/` (and `extension.{html,css,js}` to match if desired).
3. Preview locally on your machine after cloning (no DA login needed, and matches Experience Workspace's `?ref=local` port):
   ```bash
   node scripts/serve.mjs
   # Open http://localhost:3000/tools/extension/extension.html?demo=1
   ```
4. Build out `model.js`, `da.js`, `panel.js`, and `extension.css` following [skills/ew-extension-builder/SKILL.md](./skills/ew-extension-builder/SKILL.md).
5. Run checks before deploying:
   ```bash
   npm install
   npm test
   npm run lint
   ```
6. Host via AEM Code Sync or GitHub Pages and register the extension in your site's DA `library` config sheet ([hosting & registration guide](./docs/hosting-and-registration.md)).

## What's Inside

| Path | Purpose |
| --- | --- |
| [AGENTS.md](./AGENTS.md) | Entry point & routing for AI coding agents (`CLAUDE.md` points here via `@AGENTS.md`) |
| [skills/ew-extension-builder/SKILL.md](./skills/ew-extension-builder/SKILL.md) | End-to-end build, Spectrum 2 upgrade, verification, and 10-point ship checklist |
| [docs/ew-sdk.md](./docs/ew-sdk.md) | Verified `DA_SDK` handshake, capabilities, actions, drag/drop, live docs, comparison, DA/AEM REST endpoints |
| [docs/spectrum-2-nx2.md](./docs/spectrum-2-nx2.md) | `nx2` stylesheets, `--s2-*` light/dark tokens, shared Web Components, icon bundling, and known gotchas |
| [docs/security-and-assistant.md](./docs/security-and-assistant.md) | Strict CSP + SHA-256 importmap hash, XSS rules, `localStorage` credentials, upgraded EW assistant rules |
| [docs/hosting-and-registration.md](./docs/hosting-and-registration.md) | DA `library` sheet row format, AEM Code Sync vs GitHub Pages, smoke testing on a throwaway site |
| [tools/extension/](./tools/extension/) | Working, zero-build Spectrum 2 starter panel with 2 tabs, `nx-search`, `nx-picker`, `nx-menu`, `nx-segmented-btn`, `nx-switch`, `showToast`, drag-and-drop, and `?demo=1` mode |
| [test/model.test.js](./test/model.test.js) | Unit tests + automated CSP importmap hash & S2 icon integrity checks (`node --test`) |

## Live XSC Reference Extensions

- **[ew-image-studio](https://github.com/AEMXSC/ew-image-studio)** — Full GA-grade panel with Google Gemini image generation, `makeDraggable`, `subscribeLiveDocument`, `sendHTML({ replace: true })`, `nx-card`, `nx-picker`, `nx-menu`, `nx-search`, and `localStorage` API key setup.
- **[ew-monday](https://github.com/AEMXSC/ew-monday)** — Dual-tab workflow panel (`Workspaces` / `Settings`), `nx-picker`, `nx-menu`, DA + AEM status integration, and personal OAuth/token handling.
- **[ew-locale-browser](https://github.com/scherneff/ew-locale-browser)** — Multi-locale coverage & comparison panel upgraded to `nx2` Spectrum 2 (`nx-search`, `nx-picker`, S2 underline tabs, status lights, `openComparison`, `setHash`).

## Architecture

```mermaid
flowchart LR
  EW["Experience Workspace Host"] <-->|"PostMessage / DA_SDK"| EXT["Starter Extension (tools/extension/)"]
  EXT -->|"nx2 CSS & Shared Web Components"| NX2["da.live/nx2 Spectrum 2"]
  EXT -->|"daFetch (Auto IMS Auth)"| DA["admin.da.live / admin.hlx.page"]
  EXT -->|"Keys stay local only"| LS["Browser localStorage"]
```

## Official Adobe Docs

Experience Workspace extensions are micro-frontends built on `DA_SDK` (whether vanilla JS, Lit, React, etc. — this starter keeps a zero-build footprint recommended by Adobe):

- [Developing apps & plugins (aem.live)](https://www.aem.live/docs/ew/developing/apps-plugins)
- [Extending Edge Delivery Services with micro-frontends (aem.live)](https://www.aem.live/docs/ew/developing/micro-frontends)
- [Build Smarter Workflows with Experience Workspace (Adobe Developers Live 2026)](https://adobelabs.dev/events/dev-live26/experience-workspace/)
