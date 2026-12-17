/**
 * Entrypoint: sets codeBase before loading shared nx2 Spectrum 2 components,
 * connects DA_SDK (falling back to demo mode cleanly), and mounts the panel.
 */
import { setConfig } from 'https://da.live/nx2/scripts/nx.js';
import { connectSdk } from './da.js';
import { mountPanel } from './panel.js';
import { browserStorage, panelStore } from './storage.js';
import { CODE_BASE } from './ui.js';

const SHARED_COMPONENTS = [
  'search/search',
  'picker/picker',
  'menu/menu',
  'segmented-btn/segmented',
  'switch/switch',
  'toast/toast',
].map((name) => `https://da.live/nx2/blocks/shared/${name}.js`);

async function init() {
  const root = document.getElementById('app');
  await setConfig({ codeBase: CODE_BASE });
  await Promise.all(SHARED_COMPONENTS.map((url) => import(url)));

  const params = new URLSearchParams(window.location.search);
  const client = await connectSdk({ forceDemo: params.get('demo') === '1' });
  const { store, persistent } = panelStore();

  mountPanel(root, {
    client,
    storage: browserStorage(store),
    persistent,
  });
}

init().catch((err) => {
  const root = document.getElementById('app');
  if (root) root.textContent = `Extension could not start: ${err.message}`;
});
