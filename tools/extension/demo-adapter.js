/**
 * Offline demo data and simulated actions for ?demo=1 standalone previews.
 */
import { buildBlockHtml } from './model.js';

const DEMO_ITEMS = [
  { id: 'home', title: 'Homepage hero campaign', path: '/index', type: 'page', status: 'live' },
  { id: 'autumn', title: 'Autumn roast collection', path: '/campaigns/autumn-roast', type: 'page', status: 'preview' },
  { id: 'beans', title: 'Single-origin catalog', path: '/products/single-origin', type: 'folder', status: 'live' },
  { id: 'media', title: 'Espresso photography kit', path: '/media/studio', type: 'image', status: 'draft' },
];

export function createDemoAdapter() {
  return {
    mode: 'demo',
    async listItems() {
      return [...DEMO_ITEMS];
    },
    insertHtml(item) {
      return { ok: true, html: buildBlockHtml(item) };
    },
    askAssistant(prompt) {
      return { ok: true, prompt };
    },
    openItem(item) {
      return { ok: true, path: item.path };
    },
  };
}
