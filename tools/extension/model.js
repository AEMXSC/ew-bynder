/**
 * Pure domain helpers (Node-testable, zero DOM dependencies).
 */

export const STATUS_META = {
  live: { label: 'Live', variant: 'live' },
  preview: { label: 'Preview', variant: 'preview' },
  draft: { label: 'Draft', variant: 'draft' },
};

/** Validates an http(s) URL; returns empty string for javascript:, data:, or invalid URLs. */
export function safeUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const parsed = new URL(value.trim());
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : '';
  } catch {
    return '';
  }
}

/** Escapes HTML special characters for safe HTML fragment assembly. */
export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** Filters items by free-text query and optional status value. */
export function filterItems(items, { query = '', status = 'all' } = {}) {
  const needle = query.trim().toLowerCase();
  return (items ?? []).filter((item) => {
    if (status !== 'all' && item.status !== status) return false;
    if (!needle) return true;
    return [item.title, item.path, item.type]
      .some((part) => String(part ?? '').toLowerCase().includes(needle));
  });
}

/** Formats the active Experience Workspace site/path header summary. */
export function summarizeContext({ org = '', site = '', path = '/' } = {}, { embedded = false, demo = false } = {}) {
  if (demo || !org || !site) return 'Demo mode · sample workspace';
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${org}/${site}${cleanPath}${embedded ? '' : ' · standalone'}`;
}

/** Builds an EDS-compatible HTML block string with escaped text and validated link. */
export function buildBlockHtml(item) {
  const title = escapeHtml(item?.title || 'Untitled');
  const path = escapeHtml(item?.path || '/');
  const status = escapeHtml(STATUS_META[item?.status]?.label || 'Draft');
  return `<div class="teaser"><div><div><h3>${title}</h3><p>${path} (${status})</p></div></div></div>`;
}
