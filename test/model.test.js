import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CROP_PRESETS,
  escapeHtml,
  formatDimensions,
  hasLimitedRights,
  imageHtml,
  insertHtml,
  isCspAllowedPortal,
  normalizePortal,
  parseTags,
  placement,
  safeUrl,
  searchUrl,
  toAsset,
  transformUrl,
} from '../tools/bynder/model.js';
import { DEMO_MEDIA, createDemoClient } from '../tools/bynder/demo-adapter.js';
import { browserStorage, memoryStore } from '../tools/bynder/storage.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXT_DIR = path.join(ROOT_DIR, 'tools', 'bynder');
const PORTAL = 'brand.bynder.com';

const asset = (overrides = {}) => toAsset({
  id: 'ABC-123',
  name: 'Ocean suite',
  description: 'An oceanfront suite',
  type: 'image',
  width: 6000,
  height: 4000,
  ...overrides,
});

describe('URL and HTML safety', () => {
  it('safeUrl allows only http(s) URLs', () => {
    assert.equal(safeUrl('https://da.live/nx2/styles/styles.css'), 'https://da.live/nx2/styles/styles.css');
    assert.equal(safeUrl('http://localhost:3000/test'), 'http://localhost:3000/test');
    assert.equal(safeUrl(['javascript', ':alert(1)'].join('')), '');
    assert.equal(safeUrl('data:text/html,<script>alert(1)</script>'), '');
    assert.equal(safeUrl('not a url'), '');
    assert.equal(safeUrl(null), '');
  });

  it('escapeHtml escapes every HTML special character', () => {
    assert.equal(escapeHtml('a\'b<c>"d"&e'), 'a&#39;b&lt;c&gt;&quot;d&quot;&amp;e');
    assert.equal(escapeHtml(null), '');
  });

  it('imageHtml escapes src, alt and title and adds size only when both are known', () => {
    const html = imageHtml({
      src: 'https://brand.bynder.com/transform/1/a"b.jpg?io=x&y=1',
      alt: '<script>alert(1)</script> "suite"',
      width: 1920,
      height: 1080,
      assetId: '"><img onerror=x>',
    });
    assert.ok(!html.includes('<script>'));
    assert.equal((html.match(/<img /g) ?? []).length, 1);
    assert.ok(html.includes('src="https://brand.bynder.com/transform/1/a&quot;b.jpg?io=x&amp;y=1"'));
    assert.ok(html.includes('alt="&lt;script&gt;alert(1)&lt;/script&gt; &quot;suite&quot;"'));
    assert.ok(html.includes('width="1920" height="1080"'));
    assert.ok(html.includes('title="Bynder asset &quot;&gt;&lt;img onerror=x&gt;"'));
    assert.equal(imageHtml({ src: 'https://brand.bynder.com/a', width: 10 }), '<img src="https://brand.bynder.com/a" alt="">');
    assert.equal(insertHtml('<img src="a" alt="">'), '<p><img src="a" alt=""></p>');
    assert.equal(insertHtml(''), '');
  });
});

describe('portal host', () => {
  it('accepts a bare HTTPS host and normalizes a pasted URL', () => {
    assert.equal(normalizePortal(PORTAL), PORTAL);
    assert.equal(normalizePortal('  https://Brand.Bynder.com/ '), PORTAL);
    assert.equal(normalizePortal('assets.example.com'), 'assets.example.com');
  });

  it('rejects anything that is not a bare host', () => {
    [
      'http://brand.bynder.com', 'brand.bynder.com/path', 'brand.bynder.com:8443', 'user@brand.bynder.com',
      'https://brand.bynder.com/?x=1', 'localhost', '10.0.0.1', 'brand..bynder.com', '-brand.bynder.com',
      ['javascript', ':alert(1)'].join(''), '', null, 42,
    ].forEach((value) => assert.equal(normalizePortal(value), '', String(value)));
  });

  it('knows which hosts the shipped CSP allows', () => {
    assert.equal(isCspAllowedPortal(PORTAL), true);
    assert.equal(isCspAllowedPortal('brand.getbynder.com'), true);
    assert.equal(isCspAllowedPortal('assets.example.com'), false);
    assert.equal(isCspAllowedPortal('evilbynder.com'), false);
    assert.equal(isCspAllowedPortal('bynder.com'), false);
  });
});

describe('Bynder search URL', () => {
  it('builds /api/v4/media/ with keyword, type, tags, limit, page and orderBy', () => {
    const url = new URL(searchUrl(PORTAL, {
      keyword: ' ocean suite ', type: 'image', tags: 'beach, spa ,', limit: 24, page: 2, orderBy: 'dateModified desc',
    }));
    assert.equal(url.origin, `https://${PORTAL}`);
    assert.equal(url.pathname, '/api/v4/media/');
    assert.equal(url.searchParams.get('keyword'), 'ocean suite');
    assert.equal(url.searchParams.get('type'), 'image');
    assert.equal(url.searchParams.get('tags'), 'beach,spa');
    assert.equal(url.searchParams.get('limit'), '24');
    assert.equal(url.searchParams.get('page'), '2');
    assert.equal(url.searchParams.get('orderBy'), 'dateModified desc');
  });

  it('omits empty filters and clamps limit and page', () => {
    const url = new URL(searchUrl(PORTAL, { type: 'all', limit: 5000, page: 0 }));
    assert.deepEqual([...url.searchParams.keys()].sort(), ['limit', 'page']);
    assert.equal(url.searchParams.get('limit'), '1000');
    assert.equal(url.searchParams.get('page'), '1');
    assert.throws(() => searchUrl('http://evil.example', {}), /invalid-portal/);
  });

  it('parseTags trims and drops empty tags', () => {
    assert.deepEqual(parseTags(' a, b ,,c '), ['a', 'b', 'c']);
    assert.deepEqual(parseTags(['x', ' ', 'y']), ['x', 'y']);
    assert.deepEqual(parseTags(undefined), []);
  });
});

describe('Dynamic Asset Transformation URLs', () => {
  it('builds a fill URL from the portal when there is no transformBaseUrl', () => {
    assert.equal(
      transformUrl(asset(), { portal: PORTAL, preset: 'hero' }),
      'https://brand.bynder.com/transform/ABC-123/Ocean%20suite?io=transform:fill,width:1920,height:1080',
    );
  });

  it('starts from transformBaseUrl when Bynder sends one', () => {
    const a = asset({ transformBaseUrl: 'https://brand.bynder.com/transform/ABC-123/ocean-suite' });
    assert.equal(
      transformUrl(a, { portal: PORTAL, preset: 'card' }),
      'https://brand.bynder.com/transform/ABC-123/ocean-suite?io=transform:fill,width:1200,height:900',
    );
    const unsafe = asset({ transformBaseUrl: ['javascript', ':alert(1)'].join('') });
    assert.match(transformUrl(unsafe, { portal: PORTAL, preset: 'square' }), /^https:\/\/brand\.bynder\.com\/transform\/ABC-123\//);
  });

  it('maps every crop preset to a fill URL; Original uses the asset size', () => {
    const sizes = Object.fromEntries(CROP_PRESETS.map((p) => [
      p.value, transformUrl(asset(), { portal: PORTAL, preset: p.value }),
    ]));
    assert.match(sizes.original, /io=transform:fill,width:6000,height:4000$/);
    assert.match(sizes.hero, /width:1920,height:1080$/);
    assert.match(sizes.card, /width:1200,height:900$/);
    assert.match(sizes.square, /width:1080,height:1080$/);
    assert.equal(
      transformUrl(asset({ width: 0, height: 0 }), { portal: PORTAL }),
      'https://brand.bynder.com/transform/ABC-123/Ocean%20suite',
    );
  });

  it('adds focuspoint, format and quality, clamped to valid values', () => {
    const url = transformUrl(asset(), {
      portal: PORTAL, preset: 'square', focus: { x: 1.4, y: 0.25 }, format: 'jpg', quality: 250,
    });
    assert.ok(url.endsWith('?io=transform:fill,width:1080,height:1080&focuspoint=1,0.25&format=jpg&quality=100'));
    const ignored = transformUrl(asset(), { portal: PORTAL, preset: 'square', format: 'gif', focus: { x: 'a' } });
    assert.ok(ignored.endsWith('?io=transform:fill,width:1080,height:1080'));
    assert.equal(transformUrl(asset(), {}), '');
  });
});

describe('assets, rights and placement', () => {
  it('reads property_limitedrights in all the shapes Bynder sends', () => {
    [true, 1, 'Yes', ['Yes'], ['', 'limited']].forEach((v) => assert.equal(hasLimitedRights({ property_limitedrights: v }), true, String(v)));
    [undefined, null, false, 0, '', 'false', 'No', [], ['']].forEach((v) => assert.equal(hasLimitedRights({ property_limitedrights: v }), false, String(v)));
    assert.equal(hasLimitedRights(null), false);
  });

  it('toAsset maps Bynder fields and drops unsafe thumbnail URLs', () => {
    const a = toAsset({
      id: 7,
      name: '  ',
      tags: ['beach', ' '],
      type: 'image',
      width: '6000',
      height: -1,
      extension: ['jpg'],
      thumbnails: { thul: ['javascript', ':x'].join(''), webimage: 'https://brand.bynder.com/w.jpg' },
      property_limitedrights: ['Yes'],
    });
    assert.equal(a.id, '7');
    assert.equal(a.name, 'Untitled asset');
    assert.deepEqual(a.tags, ['beach']);
    assert.equal(a.width, 6000);
    assert.equal(a.height, 0);
    assert.equal(a.extension, 'jpg');
    assert.equal(a.thumb, '');
    assert.equal(a.preview, 'https://brand.bynder.com/w.jpg');
    assert.equal(a.limitedRights, true);
  });

  it('placement uses the preset size, edited alt text and the asset id', () => {
    const p = placement(asset({ property_limitedrights: true }), { portal: PORTAL, preset: 'hero', alt: 'Suite "view"' });
    assert.equal(p.width, 1920);
    assert.equal(p.height, 1080);
    assert.equal(p.limitedRights, true);
    assert.equal(
      p.html,
      '<img src="https://brand.bynder.com/transform/ABC-123/Ocean%20suite?io=transform:fill,width:1920,height:1080" alt="Suite &quot;view&quot;" width="1920" height="1080" title="Bynder asset ABC-123">',
    );
  });

  it('placement: decorative images get alt="" and videos are placed as their poster', () => {
    assert.match(placement(asset(), { portal: PORTAL, decorative: true, alt: 'ignored' }).html, / alt="" /);
    assert.equal(placement(asset(), { portal: PORTAL }).alt, 'An oceanfront suite');
    const video = placement(asset({ type: 'video', thumbnails: { webimage: 'https://brand.bynder.com/poster.jpg' } }), { portal: PORTAL, preset: 'hero' });
    assert.equal(video.src, 'https://brand.bynder.com/poster.jpg');
    assert.equal(video.width, 6000);
    assert.equal(formatDimensions(1920, 1080), '1920 × 1080');
    assert.equal(formatDimensions(0, 1080), '');
  });
});

describe('demo mode and storage', () => {
  it('has twelve sample assets, two with limited rights, and filters like the API', async () => {
    assert.equal(DEMO_MEDIA.length, 12);
    assert.equal(DEMO_MEDIA.filter(hasLimitedRights).length, 2);
    const client = createDemoClient({ delay: 0 });
    const videos = await client.search({ type: 'video' });
    assert.equal(videos.assets.length, 2);
    assert.ok(videos.assets.every((a) => a.type === 'video'));
    const spa = await client.search({ keyword: 'SPA' });
    assert.ok(spa.assets.some((a) => a.name === 'Spa treatment room'));
    const tagged = await client.search({ tags: 'pool, leisure' });
    assert.deepEqual(tagged.assets.map((a) => a.name).sort(), ['Infinity pool over the bay', 'Poolside cabanas']);
    const first = await client.search({ limit: 8 });
    const second = await client.search({ limit: 8, page: 2 });
    assert.equal(first.hasMore, true);
    assert.equal(second.assets.length, 4);
    assert.equal(second.hasMore, false);
  });

  it('every demo image exists and the folder has credits', () => {
    DEMO_MEDIA.forEach((raw) => {
      const file = path.join(EXT_DIR, 'demo', path.basename(new URL(raw.thumbnails.thul).pathname));
      assert.ok(fs.existsSync(file), `Missing demo image ${file}`);
    });
    assert.ok(fs.existsSync(path.join(EXT_DIR, 'demo', 'CREDITS.md')));
  });

  it('storage is namespaced and Disconnect clears only the portal and token', () => {
    const store = memoryStore();
    store.setItem('other', 'keep');
    const s = browserStorage(store);
    s.setSetting('portal', PORTAL);
    s.setSetting('token', 'tok');
    assert.equal(store.getItem('ew-bynder:token'), '"tok"');
    s.clearSettings();
    assert.equal(s.getSetting('portal'), null);
    assert.equal(s.getSetting('token'), null);
    assert.equal(store.getItem('other'), 'keep');
  });
});

describe('CSP and icon integrity', () => {
  const html = fs.readFileSync(path.join(EXT_DIR, 'bynder.html'), 'utf8');
  const csp = html.match(/http-equiv="Content-Security-Policy"[\s\S]*?content="([^"]+)"/)?.[1] ?? '';
  const directive = (name) => csp.split(';').map((d) => d.trim()).find((d) => d.startsWith(`${name} `)) ?? '';

  it('bynder.html CSP sha256 matches inline importmap hash', () => {
    const scriptMatch = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
    assert.ok(scriptMatch, 'Expected inline importmap script');
    const digest = crypto.createHash('sha256').update(scriptMatch[1], 'utf8').digest('base64');
    assert.ok(csp, 'Expected Content-Security-Policy meta tag');
    assert.ok(csp.includes(`'sha256-${digest}'`), `CSP does not contain expected importmap hash 'sha256-${digest}'`);
  });

  it('allows Bynder portals in connect-src and img-src only', () => {
    const bynder = ['https://*.bynder.com', 'https://*.getbynder.com'];
    bynder.forEach((host) => {
      assert.ok(directive('connect-src').split(' ').includes(host), `connect-src missing ${host}`);
      assert.ok(directive('img-src').split(' ').includes(host), `img-src missing ${host}`);
    });
    ['default-src', 'script-src', 'style-src', 'font-src'].forEach((name) => {
      assert.ok(!directive(name).includes('bynder'), `${name} must not allow Bynder`);
    });
    assert.ok(!csp.includes("'unsafe-inline'"));
    assert.ok(directive('default-src').includes("'none'"));
  });

  it('all panel and nx2-required S2 icons exist with id="icon"', () => {
    const referenced = new Set(['chevronleft-10', 'search-20', 'close-20', 'more-20']);
    const sources = fs.readdirSync(EXT_DIR).filter((f) => f.endsWith('.js'))
      .map((f) => fs.readFileSync(path.join(EXT_DIR, f), 'utf8'));
    for (const src of sources) {
      for (const m of src.matchAll(/\bicon\(['"]([a-z0-9-]+)['"](?:,\s*(\d+))?\)/g)) referenced.add(`${m[1]}-${m[2] ?? 20}`);
      for (const m of src.matchAll(/\bicon:\s*['"]([a-z0-9-]+)['"]/g)) referenced.add(`${m[1]}-20`);
      for (const m of src.matchAll(/iconButton\(['"]([a-z0-9-]+)['"]/g)) referenced.add(`${m[1]}-20`);
    }
    assert.ok(referenced.size > 4, 'Expected panel icons to be found');

    const iconsDir = path.join(EXT_DIR, 'img', 'icons');
    for (const iconKey of referenced) {
      const filePath = path.join(iconsDir, `s2-icon-${iconKey}-n.svg`);
      assert.ok(fs.existsSync(filePath), `Missing icon SVG: ${filePath}`);
      assert.ok(fs.readFileSync(filePath, 'utf8').includes('id="icon"'), `Icon SVG missing id="icon": ${filePath}`);
    }
  });

  it('rail icon is a 20x20 currentColor SVG', () => {
    const svg = fs.readFileSync(path.join(EXT_DIR, 'icon.svg'), 'utf8');
    assert.match(svg, /viewBox="0 0 20 20"/);
    assert.match(svg, /currentColor/);
  });
});
