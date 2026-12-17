/**
 * Experience Workspace DA_SDK bridge and DA API client with standalone ?demo=1 fallback.
 */
import DA_SDK from 'https://da.live/nx/utils/sdk.js';
import { createDemoAdapter } from './demo-adapter.js';
import { buildBlockHtml } from './model.js';

const DA_ADMIN = 'https://admin.da.live';
const SDK_TIMEOUT_MS = 2500;

function readCapabilities(capabilities = {}, actions = {}) {
  return {
    liveDocument: capabilities.liveDocument === 1 && typeof actions.subscribeLiveDocument === 'function',
    sendHTMLReplace: capabilities.sendHTMLReplace === 1 && typeof actions.sendHTML === 'function',
    dragDrop: capabilities.dragDrop === 1 && typeof actions.makeDraggable === 'function',
    chatTurnCompleted: capabilities.chatTurnCompleted === 1 && typeof actions.subscribeChatTurnCompleted === 'function',
    daFetch: typeof actions.daFetch === 'function',
  };
}

function mapDaEntry(entry, org, site) {
  const prefix = `/${org}/${site}`;
  const path = entry.path?.startsWith(prefix) ? entry.path.slice(prefix.length) : `/${entry.name}`;
  return {
    id: path,
    title: entry.name,
    path: path.replace(/\.html$/i, '') || '/index',
    type: entry.ext ? 'page' : 'folder',
    status: 'draft',
  };
}

/** Connects to Experience Workspace SDK or returns a demo-capable client. */
export async function connectSdk({ forceDemo = false } = {}) {
  const timeout = new Promise((resolve) => { setTimeout(() => resolve(null), SDK_TIMEOUT_MS); });
  const sdk = forceDemo ? null : await Promise.race([DA_SDK, timeout]).catch(() => null);

  const params = new URLSearchParams(window.location.search);
  const context = sdk?.context ?? {
    org: params.get('org') ?? '',
    site: params.get('site') ?? '',
    path: params.get('path') ?? '/',
  };
  const page = { org: context.org, site: context.site || context.repo || '', path: context.path || '/' };
  const actions = sdk?.actions ?? {};
  const caps = readCapabilities(sdk?.capabilities, actions);
  const demoMode = forceDemo || !sdk;
  const demo = demoMode ? createDemoAdapter() : null;

  return {
    embedded: Boolean(sdk),
    demo: demoMode,
    page,
    caps,
    actions,
    async listItems() {
      if (demo) return demo.listItems();
      const resp = await actions.daFetch(`${DA_ADMIN}/list/${page.org}/${page.site}/`);
      if (!resp.ok) throw new Error(`Could not list DA items (${resp.status}).`);
      const entries = await resp.json();
      return entries.slice(0, 20).map((entry) => mapDaEntry(entry, page.org, page.site));
    },
    insertHtml(item) {
      const html = buildBlockHtml(item);
      if (demo) return demo.insertHtml(item);
      if (typeof actions.sendHTML === 'function') actions.sendHTML(html);
      return { ok: true, html };
    },
    openItem(item) {
      if (demo) return demo.openItem(item);
      if (typeof actions.setHash === 'function') actions.setHash(`/${page.org}/${page.site}${item.path}`);
      return { ok: true, path: item.path };
    },
    askAssistant(prompt) {
      if (demo) return demo.askAssistant(prompt);
      if (typeof actions.setPrompt === 'function') actions.setPrompt(prompt, { autoSend: false });
      return { ok: true, prompt };
    },
    async makeDraggable(element, getHtml) {
      if (typeof actions.makeDraggable !== 'function') return () => {};
      return actions.makeDraggable({
        element,
        getData: () => ({ data: { 'text/html': getHtml() } }),
      });
    },
  };
}
