# ew-extension-starter

Zero-build starter repository and coding-agent guide for building Adobe Experience Workspace (EW) right-rail extensions using `DA_SDK` (`da.live/nx/utils/sdk.js`) and the official `nx2` Spectrum 2 UI system (`da.live/nx2/*`).

## Routing

| Task | Read first |
| --- | --- |
| Build or upgrade an EW extension | [skills/ew-extension-builder/SKILL.md](./skills/ew-extension-builder/SKILL.md) |
| Experience Workspace SDK (`DA_SDK`, `actions`, `daFetch`) | [docs/ew-sdk.md](./docs/ew-sdk.md) |
| Spectrum 2 styling, tokens, and `nx2` shared components | [docs/spectrum-2-nx2.md](./docs/spectrum-2-nx2.md) |
| CSP hash, secrets storage, and upgraded EW assistant rules | [docs/security-and-assistant.md](./docs/security-and-assistant.md) |
| Hosting, AEM Code Sync, GitHub Pages, DA `library` config | [docs/hosting-and-registration.md](./docs/hosting-and-registration.md) |
| Runnable Spectrum 2 starter panel (`?demo=1` works offline-auth) | [tools/extension/extension.html](./tools/extension/extension.html) |
| Unit, CSP hash, and icon integrity tests | [test/model.test.js](./test/model.test.js) |

## Stack & Commands

- Vanilla ES modules (`type: "module"`), zero runtime dependencies, no build step.
- Test: `npm test` (`node --test test/*.test.js`)
- Lint: `npm run lint` (ESLint `@adobe/helix` + Stylelint `stylelint-config-standard`)
- Local preview: `node scripts/serve.mjs` -> `http://localhost:3000/tools/extension/extension.html?demo=1`

## Repo Guardrails

- Keep runtime extension files under `tools/<name>/` and list non-deployed dev folders in `.hlxignore`.
- Preserve the exact `da-lit` import map string if reusing the CSP `'sha256-...'` hash; re-run `npm test` to verify.
- Never commit `.env` files, API keys, or IMS tokens; external user keys stay in browser `localStorage`.
