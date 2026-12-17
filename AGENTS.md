# ew-bynder

Bynder asset panel for Adobe Experience Workspace (EW): a zero-build right-rail extension built on `DA_SDK` (`da.live/nx/utils/sdk.js`) and the `nx2` Spectrum 2 UI system. Authors search their Bynder portal and insert, replace or drag approved assets onto the page as Dynamic Asset Transformation (DAT) `<img>` URLs. Read-only: never uploads to Bynder.

## Routing

| Task | Read first |
| --- | --- |
| Product scope, Phase 0 status, auth, CSP for custom portals | [README.md](./README.md) |
| Build rules and pre-ship checklist | [skills/ew-extension-builder/SKILL.md](./skills/ew-extension-builder/SKILL.md) |
| Experience Workspace SDK (`DA_SDK`, `actions`, `sendHTML`, `makeDraggable`) | [docs/ew-sdk.md](./docs/ew-sdk.md) |
| Spectrum 2 styling, tokens, and `nx2` shared components | [docs/spectrum-2-nx2.md](./docs/spectrum-2-nx2.md) |
| CSP hash, secrets storage, and upgraded EW assistant rules | [docs/security-and-assistant.md](./docs/security-and-assistant.md) |
| Hosting, AEM Code Sync, DA `library` registration | [docs/hosting-and-registration.md](./docs/hosting-and-registration.md) |
| The panel (`?demo=1` works with no Bynder token and no EW sign-in) | [tools/bynder/bynder.html](./tools/bynder/bynder.html) |
| Bynder REST calls and DAT URL / `<img>` builders | [tools/bynder/api.js](./tools/bynder/api.js), [tools/bynder/model.js](./tools/bynder/model.js) |
| Tests: model, CSP hash, icons, demo data, API client (stubbed fetch) | [test/](./test/) |
| Marketplace listing | [marketplace/row.json](./marketplace/row.json) |

## Stack & Commands

- Vanilla ES modules (`type: "module"`), zero runtime dependencies, no build step.
- Test: `npm test` (`node --test test/*.test.js`)
- Lint: `npm run lint` (ESLint `@adobe/helix` + Stylelint `stylelint-config-standard`)
- Local preview: `npm run dev` -> `http://localhost:3000/tools/bynder/bynder.html?demo=1`

## Repo Guardrails

- Runtime files live in `tools/bynder/`; non-deployed dev folders are listed in `.hlxignore`.
- Never commit tokens, real portal hosts or customer/brand names. Use `brand.bynder.com` in examples. The portal and token live only in browser `localStorage` (`ew-bynder:` keys).
- CSP allows Bynder only in `connect-src` and `img-src` (`https://*.bynder.com https://*.getbynder.com`). Keep the `da-lit` import map string exact; `npm test` checks its hash.
- Every value in placed HTML goes through `escapeHtml()` in `model.js`; UI uses `el()` text nodes, never `innerHTML` with remote data.
- Never auto-retry a timed-out `sendHTML`. Copy replace/drag behaviour from ew-image-studio, not new inventions.
- Phase 0 (CORS, what a published page serves, `Bearer` prefix) is OPEN until verified with a real portal; record results in README.md.
- Describe it as "built by Adobe on the Experience Workspace extension SDK". Never native, official, certified, or a Bynder product. No Bynder logo.
