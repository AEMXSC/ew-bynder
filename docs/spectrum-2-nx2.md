# `nx2` Spectrum 2 UI Reference

How Experience Workspace extensions achieve GA/Eng visual parity using `da.live/nx2` styles, `--s2-*` tokens, shared Web Components, and bundled S2 icons. Verified against `da-nx/nx2/` and production XSC panels.

## 1. Exact `<head>` Setup

Load the 4 official `nx2` stylesheets **before** your panel stylesheet, and place the `da-lit` import map **before** any `<script type="module">` tag:

```html
<script type="importmap">{ "imports": { "da-lit": "https://da.live/deps/lit/dist/index.js" } }</script>
<link rel="stylesheet" href="https://da.live/nx2/styles/styles.css"/>
<link rel="stylesheet" href="https://da.live/nx2/styles/buttons.css"/>
<link rel="stylesheet" href="https://da.live/nx2/styles/form.css"/>
<link rel="stylesheet" href="https://da.live/nx2/styles/spinner.css"/>
<link rel="stylesheet" href="./extension.css"/>
<script type="module" src="./extension.js"></script>
```

> Keep the import map JSON formatting **identical** (`{ "imports": { "da-lit": "https://da.live/deps/lit/dist/index.js" } }`) if you reuse the CSP hash `'sha256-ULv3vloPFudIaT9IHATtMFsFCdagPJNQM8hwIFl46Ho='`.

## 2. Shared Component Bootstrap (`codeBase` First)

Shared `nx2` components resolve SVG icons relative to `getConfig().codeBase/img/icons/`. Always call `setConfig({ codeBase })` **before** importing shared components:

```js
import { setConfig } from 'https://da.live/nx2/scripts/nx.js';

const CODE_BASE = new URL('.', import.meta.url).href.replace(/\/$/, '');
await setConfig({ codeBase: CODE_BASE });

await Promise.all([
  import('https://da.live/nx2/blocks/shared/search/search.js'),
  import('https://da.live/nx2/blocks/shared/picker/picker.js'),
  import('https://da.live/nx2/blocks/shared/menu/menu.js'),
  import('https://da.live/nx2/blocks/shared/segmented-btn/segmented.js'),
  import('https://da.live/nx2/blocks/shared/switch/switch.js'),
  import('https://da.live/nx2/blocks/shared/toast/toast.js'),
  // Optional: 'card/card.js', 'pills/pills.js', 'dialog/dialog.js', 'breadcrumb/breadcrumb.js'
]);
```

## 3. `--s2-*` Design Tokens (Light & Dark Automatic)

Include `:root { color-scheme: light dark; }` in your panel CSS. Every token in `nx2/styles/styles.css` uses CSS `light-dark(...)`:

| Category | Tokens | Notes |
| --- | --- | --- |
| Surfaces & borders | `--s2-gray-25` (canvas), `--s2-gray-50`, `--s2-gray-75`, `--s2-gray-100`, `--s2-gray-200`, `--s2-gray-300` | Use `--s2-gray-25` for panel background & cards; `--s2-gray-200` for hairlines. |
| Text | `--s2-gray-900` (strong), `--s2-gray-800` (body), `--s2-gray-700` (subdued), `--s2-gray-600` (hint) | Always use `--s2-gray-700` or higher for readable secondary copy. |
| Semantic accents | `--s2-blue-900` / `--s2-blue-100` (info/active), `--s2-green-800` / `--s2-green-100` (live/ok), `--s2-orange-900` / `--s2-orange-100` (warn/draft), `--s2-red-900` / `--s2-red-100` (error) | Pair subtle `-100` fill with `-900`/`-1000` ink. |
| Focus ring | `--s2-blue-800` (`outline: 2px solid var(--s2-blue-800); outline-offset: 2px;`) | Override shared component focus color with `--s2-focus-ring-color`. |
| Spacing | `--s2-spacing-50` (`2px`), `-75` (`4px`), `-100` (`8px`), `-200` (`12px`), `-300` (`16px`), `-400` (`24px`), `-500` (`32px`) | Note: `--s2-spacing-150` does **not** exist in `nx2/styles/styles.css`; use literal `10px` or `--s2-spacing-100`/`-200`. |
| Radius | `--s2-corner-radius-400` (`7px`), `-500` (`8px`), `-700` (`10px`), `-800` (`16px`) | Small pills/rows use `8px–12px`; panel cards/dialogs use `16px`. |
| Typography | `--s2-font-family` (`'Adobe Clean', adobe-clean, 'Trebuchet MS', sans-serif`), `--s2-body-size-xs` (`12px`), `--s2-body-size-s` (`14px`), `--s2-body-size-m` (`16px`), `--s2-heading-size-xs` (`18px`), `--s2-heading-font-weight` (`800`) | Also `--s2-component-{xs,s,m,l}-{regular,medium,bold}-{font-size,font-weight,line-height}`. |

## 4. `nx2` CSS Classes (Buttons, Forms, Spinner)

Verified from `nx2/styles/buttons.css`, `form.css`, and `spinner.css`:

- **Buttons:**
  - `.nx-btn-accent` — Blue CTA (pill shape, white text)
  - `.nx-btn-primary` — Neutral high-contrast primary CTA (`--s2-gray-800`)
  - `.nx-btn-outline` — Secondary CTA with `inset 0 0 0 2px var(--s2-gray-300)`
  - `.nx-action-btn` — Subtle gray action button (`--s2-gray-100`)
  - `.nx-action-btn-quiet` — Transparent quiet button
  - `.nx-action-btn-icon` — 32×32 icon button (add `.is-active` for pressed toggle state)
  - Modifier `.nx-btn-sm` — Compact 24px height (`12px` radius for pill CTAs)
- **Forms:** `.nx-input` (32px bordered text input), `.nx-form-field`, `.nx-field-error` + `.nx-input-error-msg`, `.nx-checkbox`
- **Spinner:** `<span class="nx-loading-spinner" aria-hidden="true"></span>` (14×14 border spinner)

## 5. Shared Web Components API

| Component | Import (`nx2/blocks/shared/...`) | Key Props / Attrs | Events |
| --- | --- | --- | --- |
| `<nx-search>` | `search/search.js` | `variant="field"`, `size="m"` or `"s"`, `label`, `placeholder`, `value`, `disabled` | `input` (`target.value`), `change`, `search-submit` (`detail.value`) |
| `<nx-picker>` | `picker/picker.js` | `variant="field"`, `size="m"` or `"s"`, `items: [{ value, label, description?, swatch?, action? } \| { divider: true }]`, `value`, `multiple`, `values`, `labelOverride`, `placeholder`, `open` | `change` (`detail.value` or `{ value, values, selected }`) |
| `<nx-menu>` | `menu/menu.js` | Child `<button slot="trigger">`, `items: [{ id, label, icon?, description?, trailing? } \| { section } \| { divider: true }]`, `placement`, `size`, `open` | `select` (`detail.id`) |
| `<nx-segmented-btn>` | `segmented-btn/segmented.js` | `label` (accessible), `size="m"` or `"sm"`, `items: [{ value, label, icon?, iconOnly? }]`, `value` | `change` (`detail.value`) |
| `<nx-switch>` | `switch/switch.js` | `label`, `checked`, `disabled`, `size="m"` or `"sm"` | `change` (`detail.checked`) |
| `<nx-card>` | `card/card.js` | `dimensions` (`s`/`m`/`l`), `size`, `selectable`, `selected`; slots `media`, `heading`, `metadata`, `actions`, `overlay-actions` | `nx-card-selection-change` (`{ selected, shiftKey }`) |
| `<nx-pills>` | `pills/pills.js` | `items: [{ id, label, type?, thumbnail?, removable?, pinnable?, pinned?, highlighted? }]`, `addEvent`, `size` | `nx-pill-remove`, `nx-pill-pin`, `nx-pill-activate` |
| `<nx-dialog>` | `dialog/dialog.js` | `title`, `closable`, `persistent`, `busy`; slot `actions` | `close` |
| `showToast()` | `toast/toast.js` | `showToast({ text, variant?, cta?, timeout? })` (`VARIANT_SUCCESS`, `VARIANT_ERROR`, `VARIANT_WARNING`) | Fire-and-forget |

## 6. S2 Icon Bundling Rules

All `nx2` shared components look up `<svg><use href="${codeBase}/img/icons/s2-icon-<name>-<size>-n.svg#icon"></use></svg>`:

- **Required when using shared components:**
  - `s2-icon-chevronleft-10-n.svg` (`nx-picker`)
  - `s2-icon-search-20-n.svg` and `s2-icon-close-20-n.svg` (`nx-search` and `nx-dialog`)
  - `s2-icon-more-20-n.svg` (`nx-menu` trigger / `nx-action-card`)
- Every SVG file **must** define `id="icon"` on its `<g>` or `<symbol>` (matching `#icon` fragment). Note that raw `S2_Icon_*` exports in `da-nx` sometimes lack `id="icon"` — copy verified sprites from `tools/extension/img/icons/`.

## 7. Proven `nx2` Gotchas & Right-Rail UX Rules

1. **Wrap `nx-picker` inside flex rows:** `nx-picker` uses `:host { display: contents; }`, so `variant="field"` (`width: 100%`) stretches across the entire flex row unless wrapped in `<div class="ext-picker-wrap">`.
2. **Guard background re-renders when popovers are open:** Calling `render()` while `<nx-picker>` or `<nx-menu>` has `.open === true` destroys the open menu. Check `popoverOpen(root)` and defer re-render cleanly (e.g., 300ms retry).
3. **Defer re-renders after `<nx-menu>` `select`:** Wrap `onSelect` handlers in `setTimeout(() => onSelect(e.detail.id))` so the component finishes closing its popover before DOM updates detach it.
4. **WAI-ARIA S2 underline tabs:** Top-level panel navigation uses `role="tablist"` + `role="tab"` buttons with `2px solid var(--s2-gray-800)` bottom indicator and Left/Right/Home/End roving `tabindex`, rather than pill toggles.
5. **Sentence case & status lights:** Section headings use sentence case (no `text-transform: uppercase`), and item states use S2 status lights (`8px` colored circle + label text) instead of heavy Spectrum 1 pill tags.
6. **Preserve focus across DOM updates:** Tag interactive controls with `data-key` and capture/restore `activeElement` + text selection offsets around full renders.
