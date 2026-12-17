import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildBlockHtml,
  escapeHtml,
  filterItems,
  safeUrl,
  summarizeContext,
} from '../tools/extension/model.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXT_DIR = path.join(ROOT_DIR, 'tools', 'extension');

describe('model helpers', () => {
  it('safeUrl allows only http(s) URLs', () => {
    assert.equal(safeUrl('https://da.live/nx2/styles/styles.css'), 'https://da.live/nx2/styles/styles.css');
    assert.equal(safeUrl('http://localhost:4173/test'), 'http://localhost:4173/test');
    const jsScheme = ['javascript', ':alert(1)'].join('');
    assert.equal(safeUrl(jsScheme), '');
    assert.equal(safeUrl('data:text/html,<script>alert(1)</script>'), '');
    assert.equal(safeUrl('not a url'), '');
    assert.equal(safeUrl(null), '');
  });

  it('filterItems filters by query and status', () => {
    const items = [
      { id: '1', title: 'Hero Banner', path: '/index', type: 'page', status: 'live' },
      { id: '2', title: 'Autumn Menu', path: '/menu', type: 'page', status: 'preview' },
      { id: '3', title: 'Media Kit', path: '/media', type: 'folder', status: 'draft' },
    ];
    assert.equal(filterItems(items).length, 3);
    assert.deepEqual(filterItems(items, { status: 'preview' }).map((i) => i.id), ['2']);
    assert.deepEqual(filterItems(items, { query: 'folder' }).map((i) => i.id), ['3']);
    assert.deepEqual(filterItems(items, { query: 'hero', status: 'live' }).map((i) => i.id), ['1']);
  });

  it('summarizeContext distinguishes live EW context from standalone/demo mode', () => {
    assert.equal(
      summarizeContext({ org: 'aemxsc', site: 'frescopa26', path: '/en-us/index' }, { embedded: true, demo: false }),
      'aemxsc/frescopa26/en-us/index',
    );
    assert.equal(
      summarizeContext({ org: 'aemxsc', site: 'frescopa26', path: 'about' }, { embedded: false, demo: false }),
      'aemxsc/frescopa26/about · standalone',
    );
    assert.equal(summarizeContext({}, { demo: true }), 'Demo mode · sample workspace');
  });

  it('buildBlockHtml escapes HTML entities to prevent XSS', () => {
    const html = buildBlockHtml({
      title: '<script>alert(1)</script>',
      path: '/"quoted"&path',
      status: 'live',
    });
    assert.ok(!html.includes('<script>'));
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.ok(html.includes('&quot;quoted&quot;&amp;path (Live)'));
    assert.equal(escapeHtml("a'b<c>"), 'a&#39;b&lt;c&gt;');
  });
});

describe('CSP and icon integrity', () => {
  it('extension.html CSP sha256 matches inline importmap hash', () => {
    const html = fs.readFileSync(path.join(EXT_DIR, 'extension.html'), 'utf8');
    const scriptMatch = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
    assert.ok(scriptMatch, 'Expected inline importmap script');

    const digest = crypto.createHash('sha256').update(scriptMatch[1], 'utf8').digest('base64');
    const cspMatch = html.match(/http-equiv="Content-Security-Policy"[\s\S]*?content="([^"]+)"/);
    assert.ok(cspMatch, 'Expected Content-Security-Policy meta tag');
    assert.ok(
      cspMatch[1].includes(`'sha256-${digest}'`),
      `CSP does not contain expected importmap hash 'sha256-${digest}'`,
    );
  });

  it('all panel and nx2-required S2 icons exist with id="icon"', () => {
    const panelJs = fs.readFileSync(path.join(EXT_DIR, 'panel.js'), 'utf8');
    const referenced = new Set(['chevronleft-10', 'search-20', 'close-20', 'more-20']);

    for (const match of panelJs.matchAll(/icon\(['"]([a-z0-9-]+)['"]\)/g)) {
      referenced.add(`${match[1]}-20`);
    }
    for (const match of panelJs.matchAll(/icon:\s*['"]([a-z0-9-]+)['"]/g)) {
      referenced.add(`${match[1]}-20`);
    }
    for (const match of panelJs.matchAll(/iconButton\(['"]([a-z0-9-]+)['"]/g)) {
      referenced.add(`${match[1]}-20`);
    }
    for (const match of panelJs.matchAll(/return\s+['"]([a-z0-9-]+)['"]/g)) {
      if (['folder', 'image', 'layers'].includes(match[1])) referenced.add(`${match[1]}-20`);
    }

    const iconsDir = path.join(EXT_DIR, 'img', 'icons');
    for (const iconKey of referenced) {
      const filePath = path.join(iconsDir, `s2-icon-${iconKey}-n.svg`);
      assert.ok(fs.existsSync(filePath), `Missing icon SVG: ${filePath}`);
      const svg = fs.readFileSync(filePath, 'utf8');
      assert.ok(svg.includes('id="icon"'), `Icon SVG missing id="icon": ${filePath}`);
    }
  });
});
