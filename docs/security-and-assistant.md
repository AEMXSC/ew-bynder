# Security, Secrets & Upgraded EW Assistant Rules

Standards for keeping Experience Workspace extensions safe against XSS/CSP bypasses, credential leaks, and incompatible Experience Workspace assistant (CMA) configurations.

## 1. Strict Content Security Policy (CSP)

Always ship a strict `<meta http-equiv="Content-Security-Policy">` in your extension HTML:

```html
<meta
  http-equiv="Content-Security-Policy"
  content="default-src 'none'; script-src 'self' https://da.live 'sha256-ULv3vloPFudIaT9IHATtMFsFCdagPJNQM8hwIFl46Ho='; style-src 'self' https://da.live; font-src https://da.live; img-src 'self' https://da.live blob: data:; connect-src 'self' https://da.live https://admin.da.live https://admin.hlx.page https://*.aem.page https://*.aem.live; base-uri 'none'; form-action 'none'; object-src 'none'"
/>
```

- **Import map hash:** `'sha256-ULv3vloPFudIaT9IHATtMFsFCdagPJNQM8hwIFl46Ho='` authorizes the exact inline string:
  ```html
  <script type="importmap">{ "imports": { "da-lit": "https://da.live/deps/lit/dist/index.js" } }</script>
  ```
  Adding a newline or extra space inside `<script type="importmap">` breaks CSP. `npm test` in this repo automatically verifies this hash.
- **Extra API hosts:** If your extension calls a third-party API (e.g., Gemini, monday.com, Workfront), add **only** that exact `https://...` origin to `connect-src`. Never use `connect-src *` or `'unsafe-inline'`.

## 2. XSS-Safe DOM Construction

Never pass user input, DA document titles, query strings, or remote API responses into `innerHTML`, `insertAdjacentHTML`, or `document.write`:

- Build UI with `document.createElement` + `document.createTextNode` (e.g., `el()` in `tools/extension/ui.js`).
- Validate every dynamic `href` or `src` through `safeUrl()` (`http:` / `https:` only — reject `javascript:` and `data:` links).
- Open external URLs with `target="_blank"` and `rel="noopener noreferrer"`.
- If constructing HTML strings for `actions.sendHTML()` or DA `source` saves, escape every interpolated value (`escapeHtml()`).

## 3. Secrets & Credentials

- **Never put API keys, bearer tokens, or `Authorization` headers into DA config sheets** (`config.json`, `mcp-servers`, `library`, or page metadata). Anyone with DA read access on the site can read config sheets, and the upgraded EW assistant ignores custom `Authorization` headers in `mcp-servers`.
- **Store external service keys in browser `localStorage`**, scoped by an extension prefix (see `tools/extension/storage.js`), with a graceful `memoryStore()` fallback when third-party storage is blocked and an explicit **Sign out / Clear key** action in `Settings`.
- **Use `daFetch` for Adobe calls:** Do not prompt authors for IMS tokens when inside Experience Workspace (`daFetch` handles `Authorization` and `x-content-source-authorization`).

## 4. Upgraded Experience Workspace Assistant Rules (CMA)

Extensions that also instruct or hand off prompts to the Experience Workspace chat assistant (`actions.setPrompt(...)`) must follow the upgraded assistant rules:

1. **Optional chat skills belong in DA `skills` sheet or Skills manager:**
   - Do **not** rely on loose unlinked `.md` files in `.da/skills/<name>.md` — add a row linking the skill in the site's DA `skills` sheet so it stays shared across site authors.
   - If a skill uses a folder under `.da/skills/<skill-name>/`, remind site admins to start one new chat on that site after initial setup or edits so the skill syncs.
   - Remind users that skills created inside chat are **personal** until saved/edited in DA.
2. **`mcp-servers` sheet is for OAuth or unauthenticated public endpoints only:**
   - Personal API-key MCP servers belong in the user's **Skills manager** inside EW chat, never in the shared DA `mcp-servers` sheet.
3. **Verify `ew.coworker` compatibility when smoke testing:**
   - When verifying chat handoff (`actions.setPrompt`), test on a throwaway site running the upgraded assistant rather than a customer demo site.
