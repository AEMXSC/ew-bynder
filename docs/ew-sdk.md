# Experience Workspace App SDK Reference

Reference for integrating right-rail extensions with Adobe Experience Workspace via `DA_SDK`. Verified against `da-nx` (`nx/utils/sdk.js`, `nx/utils/daFetch.js`, `docs/sdk-messaging.md`, `docs/comparison-sdk.md`).

> **Micro-frontends & App vs. Plugin scope:** Experience Workspace extensions are lightweight `PostMessage` micro-frontends built on `DA_SDK` (distinct from classic AEMaaCS App Builder UI Extensibility). Fullscreen apps and right-rail library plugins share the same SDK, with editor actions such as `sendHTML`, `sendText`, `closeLibrary`, `makeDraggable`, and `subscribeLiveDocument` available in library plugins.

## Handshake & Standalone Fallback

Preload the SDK in HTML `<head>` right after your import map so the `MessagePort` listener attaches before the rest of the module graph loads:

```html
<script src="https://da.live/nx/utils/sdk.js" type="module"></script>
```

Then import `DA_SDK` in JS:

```js
import DA_SDK from 'https://da.live/nx/utils/sdk.js';

const timeout = new Promise((resolve) => {
  setTimeout(() => resolve(null), 2500);
});
const sdk = await Promise.race([DA_SDK, timeout]).catch(() => null);
```

When opened inside an EW iframe, `DA_SDK` resolves once with `{ context, token, capabilities, actions }` (plus `ready: true`):

| Property | Contents | Notes |
| --- | --- | --- |
| `context` | `{ org, repo, path, ref?, branch? }` | Some hosts pass `site` instead of `repo`; normalize with `context.site \|\| context.repo`. `ref` is plugin-dev ref (e.g., `local`); `branch` is the selected site code branch. |
| `token` | IMS access token string | Automatically kept current by `daFetch` on subsequent token refresh messages. Never store in DA config or URLs. |
| `capabilities` | `{ liveDocument, sendHTMLReplace, chatTurnCompleted, dragDrop }` | Optional numeric capability flags (`1` when supported by host). |
| `actions` | Host messaging & `daFetch` helpers | See table below. |

When opened directly in a browser (outside EW), `DA_SDK` never receives the host `MessagePort`, so racing against a short timeout lets your panel fall back cleanly to `?demo=1` or standalone mode.

## Capability Negotiation Rules

Always check **both** the capability flag (when applicable) and `typeof actions.<fn> === 'function'`:

```js
const caps = {
  live: capabilities.liveDocument === 1 && typeof actions.subscribeLiveDocument === 'function',
  replace: capabilities.sendHTMLReplace === 1 && typeof actions.sendHTML === 'function',
  drag: typeof actions.makeDraggable === 'function', // true host overlay when capabilities.dragDrop === 1
  turns: capabilities.chatTurnCompleted === 1 && typeof actions.subscribeChatTurnCompleted === 'function',
  insert: typeof actions.sendHTML === 'function',
  chat: typeof actions.setPrompt === 'function',
};
```

> **Important:** Bundled SDK methods exist even against older EW hosts. An unsupported fire-and-forget command may be ignored, and an unsupported acknowledged call rejects/resolves with `'timeout'` after **15 seconds**. Never auto-retry timed-out mutations — the host may still have applied the edit.

## `actions` Reference

| Action | Signature | Host capability | Return / Behavior |
| --- | --- | --- | --- |
| `daFetch` | `(url, opts?) => Promise<Response>` | Always | Adds `Authorization: Bearer ...` and (for `admin.hlx.page` URLs) `x-content-source-authorization`. Attaches `resp.permissions` from `x-da-actions`. |
| `sendHTML` (insert) | `(html) => undefined` | Base SDK | Fire-and-forget insertion into the editor at current selection. |
| `sendHTML` (replace) | `(html, { replace: true, expected? }) => Promise<Result>` | `sendHTMLReplace === 1` | Acknowledged replacement of current block / enclosing node / selected image. |
| `sendText` | `(text) => undefined` | Base SDK | Inserts plain text into the active editor. |
| `getSelection` | `() => Promise<string>` | Base SDK (acked) | Resolves with selected HTML string; rejects with a string reason (`'No selection found'`, `'No editor view'`, `'timeout'`). |
| `saveDocument` | `() => Promise<{ ok, error? }>` | Comparison / EW host | Flushes pending collaborative edits to DA before preview/comparison. |
| `subscribeLiveDocument` | `(cb) => unsubscribe` | `liveDocument === 1` | Streams `{ html, selection: { blockIndex }, editable? }`. |
| `makeDraggable` | `({ element, getData, onResult? }) => Promise<dispose>` | `dragDrop === 1` (fallback native DnD) | Drags HTML (`data: { 'text/html' }`) or real `File` objects (`files: [file]`) onto canvas/images. |
| `openComparison` | `({ candidate, baseline }) => undefined` | EW host | `candidate`: `'document' \| 'preview' \| '/org/site/path'`; `baseline`: `'live' \| '/org/site/path'`. Fire-and-forget. |
| `closeComparison` | `() => undefined` | EW host | Closes comparison overlay without changing editor state. |
| `setPrompt` | `(text, { autoSend = false } = {}) => undefined` | EW chat host | Opens docked EW assistant and prefills (or sends if `autoSend: true`) a prompt. |
| `showPanel` | `(name) => undefined` | `nx2` shell | Opens a registered host panel (e.g., `'chat'`). |
| `subscribeChatTurnCompleted` | `(cb) => unsubscribe` | `chatTurnCompleted === 1` | Receives `{ org, site, path, sessionId, turnId, status }` (`'completed' \| 'aborted' \| 'error'`). |
| `setHash` | `(hash) => undefined` | Base SDK | Navigates host to `#/org/site/path` (pass `''` to clear). |
| `setHref` | `(href) => undefined` | Base SDK | Navigates parent window URL. |
| `closeLibrary` | `() => undefined` | Classic library | Closes the classic DA plugin/library drawer. |

## Key Usage Patterns

### 1. Replacing the Selected Block or Image Safely

```js
// Capture latest liveDoc snapshot from subscribeLiveDocument:
const result = await actions.sendHTML(blockHtml, {
  replace: true,
  expected: liveDoc ? { html: liveDoc.html, blockIndex: liveDoc.selection.blockIndex } : undefined,
});

if (!result.ok) {
  // Handle: 'unsupported', 'READ_ONLY', 'NO_TARGET', 'CROSS_TARGET',
  //         'INVALID_HTML', 'WRONG_SELECTION', 'STALE_LIVE', 'timeout', 'disconnected'
  showError(result.message || result.error);
}
```

### 2. Drag and Drop (HTML or Real Image `File`)

`getData` must be **synchronous** (fetch image blobs/Files before the drag starts):

```js
const dispose = await actions.makeDraggable({
  element: rowEl,
  getData: () => ({
    data: { 'text/html': '<div class="hero"><div><div><h2>Title</h2></div></div></div>' },
    // Or real File objects (up to 10 files; max 4.5 MB on hlx6, 20 MB otherwise):
    // files: [imageFile],
  }),
  onResult: ({ ok, error }) => {
    if (!ok && error !== 'cancelled') showError(error);
  },
});
// Call dispose() before re-rendering or removing rowEl.
```

### 3. Live Document Subscription

```js
let unsubscribe = null;
if (capabilities.liveDocument === 1 && typeof actions.subscribeLiveDocument === 'function') {
  unsubscribe = actions.subscribeLiveDocument(({ html, selection, editable }) => {
    // html is <main>...</main>; selection.blockIndex is 0-based ordinal or null
  });
}
```

### 4. Save Before Preview or Comparison

```js
const saved = await actions.saveDocument();
if (saved.ok) {
  actions.openComparison({ candidate: 'preview', baseline: 'live' });
}
```

> `openComparison` throws `TypeError('invalid-comparison')` if a source path is malformed (must be `/org/site/document`, no query string, fragment, percent escapes, or `..`).

## DA & AEM Admin REST Endpoints via `daFetch`

| Operation | Method & URL | Notes |
| --- | --- | --- |
| List folder | `GET https://admin.da.live/list/{org}/{site}/{path}` | Returns JSON entries `{ name, ext?, path, lastModified? }`; `404` means folder does not exist yet. |
| Read source | `GET https://admin.da.live/source/{org}/{site}/{path}.html` | Raw DA document HTML (`<body><header/><main>...</main><footer/></body>`). |
| Write source / media | `POST https://admin.da.live/source/{org}/{site}/{path}` (FormData `data`) | Creates or updates file (`POST` FormData `data` for binary/HTML uploads; `PUT` FormData also supported). |
| Copy page | `POST https://admin.da.live/copy/{org}/{site}/{src}` | FormData `destination=/{org}/{site}/{dest}`. |
| Read site config | `GET https://admin.da.live/config/{org}/{site}/` | Multi-sheet JSON (`:names`, `data` rows). Never store secrets here. |
| AEM page status | `GET https://admin.hlx.page/status/{org}/{site}/{branch}/{path}` | `daFetch` adds `x-content-source-authorization` automatically. Reads `preview.status`, `live.status`, `lastModified`. |
| AEM preview / publish | `POST https://admin.hlx.page/preview/{org}/{site}/{branch}/{path}` (`live/` to publish) | Requires `saveDocument()` first if editing in Canvas. |

## Official Adobe Docs

- [Developing apps & plugins (aem.live)](https://www.aem.live/docs/ew/developing/apps-plugins)
- [Extending Edge Delivery Services with micro-frontends (aem.live)](https://www.aem.live/docs/ew/developing/micro-frontends)
- [Build Smarter Workflows with Experience Workspace (Adobe Developers Live 2026)](https://adobelabs.dev/events/dev-live26/experience-workspace/)
