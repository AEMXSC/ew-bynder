import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  imageFields, imageWrites, loadRecordSchema, recordMode, selectedImageField, writeImage,
} from '../tools/bynder/record.js';
import { SDK_URL, sdkUrl } from '../tools/bynder/sdk.js';

describe('SDK source', () => {
  it('loads the da-nx branch SDK only for an allowed ?nx= branch', () => {
    assert.equal(sdkUrl(''), SDK_URL);
    assert.equal(sdkUrl('?nx=sclive'), 'https://sclive--da-nx--adobe.aem.live/nx/utils/sdk.js');
    assert.equal(sdkUrl('?nx=evil.example.com%2F'), SDK_URL);
    assert.equal(sdkUrl('?nx=other'), SDK_URL);
  });
});

const image = {
  type: 'object', title: 'Hero image', properties: { src: { type: 'string' }, alt: { type: 'string' } },
};
const pair = {
  image: { type: 'string', title: 'Image URL', pattern: '^https://' },
  imageAlt: { type: 'string', title: 'Image alt text' },
};

describe('record image fields', () => {
  it('finds nested assets and string URL/alt pairs by schema, skipping readonly and arrays', () => {
    const fields = imageFields({ properties: { data: { type: 'object',
properties: {
      hero: image,
...pair,
gallery: { type: 'array', items: image },
      locked: { ...image, readOnly: true },
text: { type: 'string', title: 'Description' },
      group: { type: 'object', title: 'Card', properties: { 'a/b~c': image } },
    } } } });
    assert.deepEqual(fields, [
      { pointer: '/data/hero', title: 'Hero image', kind: 'asset' },
      { pointer: '/data/image', altPointer: '/data/imageAlt', title: 'Image URL', kind: 'string' },
      { pointer: '/data/group/a~1b~0c', title: 'Card / Hero image', kind: 'asset' },
    ]);
    assert.equal(selectedImageField(fields, '/data/hero/src'), fields[0]);
    assert.equal(selectedImageField(fields, '/data/imageAlt'), fields[1]);
    assert.equal(selectedImageField(fields, null), null);
    assert.equal(selectedImageField(fields, null, '/data/image'), fields[1]);
    assert.equal(selectedImageField([fields[0]], null), fields[0]);
  });

  it('does not invent an image field or mix the alt fields of two pairs', () => {
    assert.deepEqual(imageFields({ properties: pair }), [{
      pointer: '/data/image', altPointer: '/data/imageAlt', title: 'Image URL', kind: 'string',
    }]);
    assert.deepEqual(imageFields({ type: 'object', properties: { url: { type: 'string', format: 'uri' } } }), []);
    const fields = imageFields({ properties: {
      ...pair,
banner: { type: 'string', title: 'Banner image', format: 'uri' },
      bannerAlt: { type: 'string', title: 'Banner alt text' },
    } });
    assert.deepEqual(fields.map((field) => field.altPointer), ['/data/imageAlt', '/data/bannerAlt']);
  });

  it('requires both advertised capabilities and SDK methods', () => {
    const actions = { subscribeLiveData() {}, setValue() {} };
    assert.equal(recordMode({ liveData: 1, setValue: 1 }, actions), true);
    assert.equal(recordMode({ liveData: 1 }, actions), false);
    assert.equal(recordMode({ liveData: 1, setValue: 1 }, {}), false);
  });

  it('loads site schemas with author auth and resolves local and shared image refs', async () => {
    const requests = [];
    const root = { $defs: { image },
properties: { data: { properties: {
      local: { $ref: '#/$defs/image' },
      remote: { $ref: 'https://headless.adobe.net/schemas/shared/image/versions/1.0.0' },
    } } } };
    const schema = await loadRecordSchema({ org: 'example', repo: 'site' }, 'test-token', 'roast', {}, async (url, options) => {
      requests.push({ url, options });
      return { ok: true, json: async () => (url.includes('admin.da.live') ? root : image) };
    });
    assert.equal(imageFields(schema).length, 2);
    assert.equal(requests[0].options.headers.Authorization, 'Bearer test-token');
    assert.equal(requests[1].options, undefined);
    await assert.rejects(loadRecordSchema({ org: 'example', site: 'site' }, '', 'roast', {}, async () => ({
      ok: false, status: 403,
    })), /403/);
  });

  it('falls back to the Helix 5 .html schema only when the .json one is missing', async () => {
    const legacy = JSON.stringify({ title: 'Roast', type: 'object', properties: pair })
      .replace('Image alt text', 'Image &lt;alt&gt; text');
    const html = `<body><main><div><pre><code>${legacy.replaceAll('"', '&quot;')}</code></pre></div></main></body>`;
    const urls = [];
    const schema = await loadRecordSchema({ org: 'example', site: 'site' }, '', 'roast', {
      daFetch: async (url) => {
        urls.push(url);
        return url.endsWith('.json') ? { ok: false, status: 404 } : { ok: true, text: async () => html };
      },
    });
    assert.deepEqual(urls.map((url) => url.split('/').pop()), ['roast.json', 'roast.html']);
    assert.equal(schema.properties.imageAlt.title, 'Image <alt> text');
    assert.deepEqual(imageFields(schema).map((field) => field.altPointer), ['/data/imageAlt']);
    await assert.rejects(loadRecordSchema({ org: 'example', site: 'site' }, '', 'roast', {
      daFetch: async (url) => (url.endsWith('.json') ? { ok: false, status: 404 } : { ok: true, text: async () => '<p>none</p>' }),
    }), /invalid/);
  });
});

describe('guarded record placement', () => {
  const placed = { src: 'https://brand.bynder.com/image', alt: 'New alt' };
  const json = { data: { image: 'old', imageAlt: 'Old alt', hero: { src: 'old', alt: 'Old' } } };

  it('writes assets as one leaf and string pairs separately with expected and path', async () => {
    const fields = imageFields({ properties: { ...pair, hero: image } });
    const calls = [];
    const actions = { setValue: async (...args) => { calls.push(args); return { ok: true }; } };
    assert.deepEqual(await writeImage(actions, imageWrites(fields[0], json, placed), '/roasts/example'), { ok: true });
    assert.deepEqual(calls, [
      ['/data/image', placed.src, { expected: 'old', path: '/roasts/example' }],
      ['/data/imageAlt', placed.alt, { expected: 'Old alt', path: '/roasts/example' }],
    ]);
    assert.deepEqual(imageWrites(fields[1], json, placed), [{
      pointer: '/data/hero', value: placed, expected: json.data.hero,
    }]);
  });

  it('stops on conflict and resumes only the pending fields after explicit confirmation', async () => {
    const field = imageFields({ properties: pair })[0];
    const writes = imageWrites(field, json, placed);
    const calls = [];
    const actions = { setValue: async (...args) => {
      calls.push(args);
      return calls.length === 2 ? { ok: false, error: 'conflict', value: 'Author alt' } : { ok: true };
    } };
    const result = await writeImage(actions, writes, '/record');
    assert.equal(result.applied, 1);
    assert.equal(result.value, 'Author alt');
    assert.deepEqual(result.pending, [writes[1]]);
    assert.equal(calls.length, 2);
    const confirmed = [{ ...result.pending[0], expected: result.value }];
    assert.deepEqual(await writeImage(actions, confirmed, '/record'), { ok: true });
    assert.equal(calls[2][0], '/data/imageAlt');
    assert.equal(calls[2][2].expected, 'Author alt');
  });

  it('does not retry timeouts or continue to dependent alt writes', async () => {
    let calls = 0;
    const result = await writeImage({ setValue: async () => {
      calls += 1;
      return { ok: false, error: 'timeout' };
    } }, imageWrites(imageFields({ properties: pair })[0], json, placed), '/record');
    assert.equal(result.error, 'timeout');
    assert.equal(calls, 1);
  });
});
