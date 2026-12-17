/**
 * Two-tab Spectrum 2 starter panel with search, picker filter, segmented toggle,
 * overflow menu, drag-and-drop, WAI-ARIA underline tabs, and local-only settings.
 */
import { showToast } from 'https://da.live/nx2/blocks/shared/toast/toast.js';
import { STATUS_META, buildBlockHtml, filterItems, summarizeContext } from './model.js';
import {
  captureFocus, el, icon, iconButton, menu, picker, popoverOpen, restoreFocus, searchField, segmented, statusLight,
  toggle,
} from './ui.js';

const FILTER_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'live', label: 'Live' },
  { value: 'preview', label: 'Preview' },
  { value: 'draft', label: 'Draft' },
];

const VIEW_OPTIONS = [
  { value: 'list', label: 'List' },
  { value: 'grid', label: 'Grid' },
];

function itemIconName(type) {
  if (type === 'folder') return 'folder';
  if (type === 'image') return 'image';
  return 'layers';
}

function wireTabKeys(tablist, currentTab, onSelect) {
  tablist.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const tabs = ['browse', 'settings'];
    let next = (tabs.indexOf(currentTab) + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    onSelect(tabs[next]);
  });
}

function buildBrowseToolbar(state, onFilterChange) {
  return el('div', { className: 'ext-toolbar' },
    searchField({
      key: 'search',
      value: state.query,
      label: 'Filter items',
      placeholder: 'Search pages or folders',
      onInput: (query) => onFilterChange({ query }),
    }),
    el('div', { className: 'ext-filter-row' },
      picker({
        key: 'status-filter',
        label: 'Filter by status',
        items: FILTER_OPTIONS,
        value: state.status,
        onChange: (status) => onFilterChange({ status }),
      }),
      segmented({
        key: 'view-mode',
        label: 'Layout view',
        items: VIEW_OPTIONS,
        value: state.viewMode,
        onChange: (viewMode) => onFilterChange({ viewMode }),
      })));
}

function buildItemRow(item, handlers, registerDisposer) {
  const status = STATUS_META[item.status] ?? STATUS_META.draft;
  const row = el('li', { className: 'ext-item' },
    el('div', { className: 'ext-item-top' },
      el('div', { className: 'ext-item-title-row' },
        icon(itemIconName(item.type)),
        el('span', { className: 'ext-item-title', title: item.title }, item.title)),
      menu({
        key: `menu-${item.id}`,
        label: `Actions for ${item.title}`,
        items: [
          { id: 'insert', label: 'Insert block', icon: 'add' },
          { id: 'open', label: 'Open in canvas', icon: 'openin' },
          { id: 'ask', label: 'Ask assistant', icon: 'aigenerate' },
        ],
        onSelect: (actionId) => handlers.onAction(actionId, item),
      })),
    el('div', { className: 'ext-item-meta' },
      el('span', { className: 'ext-item-path', title: item.path }, item.path),
      statusLight(status.variant, status.label)));

  handlers.makeDraggable(row, () => buildBlockHtml(item)).then((dispose) => {
    if (typeof dispose === 'function') registerDisposer(dispose);
  });
  return row;
}

function buildSettingsBody(state, client, storage, persistent, onPatch) {
  const keyInput = el('input', {
    id: 'ext-api-key',
    name: 'apiKey',
    key: 'api-key-input',
    type: 'password',
    autocomplete: 'off',
    className: 'nx-input',
    placeholder: 'Optional bearer / API key',
    value: state.apiKey,
    'aria-label': 'External API key',
  });
  const saveKey = (e) => {
    e?.preventDefault();
    storage.setSetting('apiKey', keyInput.value.trim());
    onPatch({ apiKey: keyInput.value.trim() });
    showToast({ text: 'Saved API key locally.' });
  };
  const capsList = Object.entries(client.caps).map(([name, enabled]) => el('li', {},
    statusLight(enabled ? 'live' : 'draft', `${name}: ${enabled ? 'on' : 'off'}`)));

  return el('div', { className: 'ext-body', role: 'tabpanel', 'aria-labelledby': 'tab-settings' },
    el('section', { className: 'ext-card' },
      el('h3', {}, 'Preferences'),
      toggle({
        key: 'compact-rows',
        label: 'Compact item rows',
        checked: state.compactRows,
        onChange: (compactRows) => {
          storage.setSetting('compactRows', compactRows);
          onPatch({ compactRows });
        },
      }),
      toggle({
        key: 'auto-refresh',
        label: 'Refresh on assistant turn',
        checked: state.autoRefresh,
        onChange: (autoRefresh) => {
          storage.setSetting('autoRefresh', autoRefresh);
          onPatch({ autoRefresh });
        },
      })),
    el('section', { className: 'ext-card' },
      el('h3', {}, 'External API key (browser only)'),
      el('p', { className: 'ext-help' }, persistent
        ? 'Stored only in this browser localStorage; never synced to DA config.'
        : 'Storage blocked in this frame; kept in memory for this session only.'),
      el('form', { className: 'ext-row', onSubmit: saveKey },
        keyInput,
        el('button', {
          key: 'save-key',
          type: 'submit',
          className: 'nx-btn-accent nx-btn-sm',
        }, 'Save'),
        el('button', {
          key: 'clear-key',
          type: 'button',
          className: 'nx-action-btn nx-btn-sm',
          onClick: () => {
            storage.setSetting('apiKey', null);
            onPatch({ apiKey: '' });
            showToast({ text: 'Cleared local API key.' });
          },
        }, 'Clear'))),
    el('section', { className: 'ext-card' },
      el('h3', {}, 'Host SDK capabilities'),
      el('ul', { className: 'ext-caps' }, capsList)));
}

export function mountPanel(root, { client, storage, persistent }) {
  const state = {
    tab: 'browse',
    items: [],
    loading: true,
    error: '',
    query: '',
    status: 'all',
    viewMode: 'list',
    compactRows: Boolean(storage.getSetting('compactRows', false)),
    autoRefresh: Boolean(storage.getSetting('autoRefresh', true)),
    apiKey: String(storage.getSetting('apiKey', '') || ''),
  };
  let disposers = [];
  let retryTimer = null;

  const patch = (next) => {
    Object.assign(state, next);
    render();
  };

  async function refresh() {
    patch({ loading: true, error: '' });
    try {
      const items = await client.listItems();
      patch({ items, loading: false });
    } catch (e) {
      patch({ loading: false, error: e.message });
    }
  }

  function handleAction(actionId, item) {
    if (actionId === 'insert') {
      client.insertHtml(item);
      showToast({ text: `Inserted "${item.title}".` });
    } else if (actionId === 'open') {
      client.openItem(item);
      showToast({ text: `Opened ${item.path}.` });
    } else if (actionId === 'ask') {
      client.askAssistant(`Review ${item.path} and suggest improvements.`);
      showToast({ text: `Prepared assistant prompt for ${item.path}.` });
    }
  }

  function renderBrowseBody() {
    const filtered = filterItems(state.items, state);
    const listClass = `ext-items${state.viewMode === 'grid' ? ' is-grid' : ''}${state.compactRows ? ' is-compact' : ''}`;
    disposers.forEach((fn) => fn());
    disposers = [];

    let contentEl;
    if (state.loading) {
      contentEl = el('div', { className: 'ext-row' },
        el('span', { className: 'nx-loading-spinner', 'aria-hidden': 'true' }),
        'Loading…');
    } else if (state.error) {
      contentEl = el('p', { className: 'ext-empty' }, state.error);
    } else if (!filtered.length) {
      contentEl = el('p', { className: 'ext-empty' }, 'No items match your current filter.');
    } else {
      contentEl = el('ul', { className: listClass }, filtered.map((item) => buildItemRow(
        item,
        { onAction: handleAction, makeDraggable: client.makeDraggable },
        (fn) => disposers.push(fn),
      )));
    }

    return el('div', {
      id: 'ext-browse-body',
      className: 'ext-body',
      role: 'tabpanel',
      'aria-labelledby': 'tab-browse',
    }, el('p', { className: 'ext-section-title' }, `Workspace items (${filtered.length})`), contentEl);
  }

  function updateFilter(next) {
    Object.assign(state, next);
    const existing = root.querySelector('#ext-browse-body');
    if (state.tab === 'browse' && existing) {
      existing.replaceWith(renderBrowseBody());
      return;
    }
    render();
  }

  function render() {
    if (popoverOpen(root)) {
      clearTimeout(retryTimer);
      retryTimer = setTimeout(render, 300);
      return;
    }
    const focus = captureFocus(root);

    const header = el('header', { className: 'ext-header' },
      el('div', { className: 'ext-brand' },
        el('div', { className: 'ext-brand-copy' },
          el('h2', { className: 'ext-title' }, 'Extension starter'),
          el('span', { className: 'ext-sub' }, summarizeContext(client.page, client)))),
      el('div', { className: 'ext-header-actions' },
        client.demo ? el('span', { className: 'ext-demo-badge' }, 'Demo') : null,
        el('button', {
          key: 'refresh-btn',
          type: 'button',
          className: 'nx-action-btn-icon nx-btn-sm',
          'aria-label': 'Refresh items',
          title: 'Refresh items',
          onClick: refresh,
        }, icon('refresh'))));

    const tablist = el('div', { role: 'tablist', 'aria-label': 'Extension views' },
      el('button', {
        id: 'tab-browse',
        key: 'tab-browse',
        type: 'button',
        role: 'tab',
        'aria-selected': String(state.tab === 'browse'),
        tabIndex: state.tab === 'browse' ? 0 : -1,
        onClick: () => patch({ tab: 'browse' }),
      }, 'Browse'),
      el('button', {
        id: 'tab-settings',
        key: 'tab-settings',
        type: 'button',
        role: 'tab',
        'aria-selected': String(state.tab === 'settings'),
        tabIndex: state.tab === 'settings' ? 0 : -1,
        onClick: () => patch({ tab: 'settings' }),
      }, 'Settings'));
    wireTabKeys(tablist, state.tab, (tab) => patch({ tab }));

    const body = state.tab === 'settings'
      ? buildSettingsBody(state, client, storage, persistent, patch)
      : renderBrowseBody();

    const footer = el('footer', { className: 'ext-footer' },
      el('span', { className: 'ext-help' }, 'Drag a card or use menu actions'),
      iconButton('aigenerate', 'Ask assistant', {
        key: 'ask-footer',
        className: 'nx-btn-accent nx-btn-sm',
        onClick: () => {
          client.askAssistant(`Summarize ${client.page.path || '/'} status and next steps.`);
          showToast({ text: 'Sent context prompt to assistant.' });
        },
      }));

    root.replaceChildren(...[
      header,
      el('nav', { className: 'ext-tabs' }, tablist),
      state.tab === 'browse' ? buildBrowseToolbar(state, updateFilter) : null,
      body,
      footer,
    ].filter(Boolean));
    restoreFocus(root, focus);
  }

  refresh();
}
