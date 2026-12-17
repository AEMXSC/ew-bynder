import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BynderError, connectionStatus, createBynderClient } from '../tools/bynder/api.js';

const PORTAL = 'brand.bynder.com';

/** A stubbed fetch: records each call and answers from `responses` in order. No live calls. */
function fakeFetch(responses) {
  const calls = [];
  const fn = async (url, opts = {}) => {
    calls.push({ url, ...opts });
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return {
      ok: (next.status ?? 200) < 400,
      status: next.status ?? 200,
      json: async () => {
        if (next.invalidJson) throw new SyntaxError('Unexpected token');
        return next.body;
      },
    };
  };
  fn.calls = calls;
  return fn;
}

const media = (n) => Array.from({ length: n }, (_, i) => ({
  id: `id-${i}`,
  name: `Asset ${i}`,
  type: 'image',
  thumbnails: { thul: `https://${PORTAL}/m/${i}/thul.jpg` },
}));

describe('Bynder client requests', () => {
  it('sends GET /api/v4/media/ with the search params', async () => {
    const fetch = fakeFetch([{ body: media(2) }]);
    const client = createBynderClient({ portal: PORTAL, token: 'tok', fetch });
    await client.search({
      keyword: 'ocean', type: 'image', tags: 'beach,spa', page: 3, limit: 24,
    });
    assert.equal(fetch.calls.length, 1);
    const url = new URL(fetch.calls[0].url);
    assert.equal(url.origin, `https://${PORTAL}`);
    assert.equal(url.pathname, '/api/v4/media/');
    assert.equal(url.searchParams.get('keyword'), 'ocean');
    assert.equal(url.searchParams.get('type'), 'image');
    assert.equal(url.searchParams.get('tags'), 'beach,spa');
    assert.equal(url.searchParams.get('page'), '3');
    assert.equal(url.searchParams.get('limit'), '24');
    assert.equal(fetch.calls[0].method, 'GET');
  });

  it('sends the token as Authorization: Bearer <token> and nothing else secret', async () => {
    const fetch = fakeFetch([{ body: [] }]);
    await createBynderClient({ portal: `https://${PORTAL}/`, token: 'perm-123', fetch }).search({ limit: 1 });
    const { headers, credentials, url } = fetch.calls[0];
    assert.equal(headers.Authorization, 'Bearer perm-123');
    assert.equal(headers.Accept, 'application/json');
    assert.equal(credentials, 'omit');
    assert.ok(url.startsWith(`https://${PORTAL}/api/v4/media/?`));
    assert.ok(!url.includes('perm-123'), 'token must never be in the URL');
  });

  it('maps results into assets and reports whether another page may exist', async () => {
    const full = await createBynderClient({ portal: PORTAL, token: 't', fetch: fakeFetch([{ body: media(3) }]) }).search({ limit: 3 });
    assert.equal(full.assets.length, 3);
    assert.equal(full.assets[0].thumb, `https://${PORTAL}/m/0/thul.jpg`);
    assert.equal(full.hasMore, true);
    const short = await createBynderClient({ portal: PORTAL, token: 't', fetch: fakeFetch([{ body: media(2) }]) }).search({ limit: 3 });
    assert.equal(short.hasMore, false);
  });

  it('refuses to call out without a valid portal or a token', async () => {
    const fetch = fakeFetch([]);
    await assert.rejects(
      createBynderClient({ portal: 'http://brand.bynder.com', token: 't', fetch }).search(),
      (e) => e instanceof BynderError && e.code === 'invalid-portal',
    );
    await assert.rejects(
      createBynderClient({ portal: PORTAL, token: '', fetch }).search(),
      (e) => e.code === 'unauthorized',
    );
    assert.equal(fetch.calls.length, 0);
  });
});

describe('Bynder client failures', () => {
  it('401 and 403 mean an invalid token', async () => {
    for (const status of [401, 403]) {
      const client = createBynderClient({ portal: PORTAL, token: 'bad', fetch: fakeFetch([{ status, body: { message: 'Unauthorized' } }]) });
      // eslint-disable-next-line no-await-in-loop
      await assert.rejects(client.search(), (e) => {
        assert.ok(e instanceof BynderError);
        assert.equal(e.code, 'unauthorized');
        assert.equal(e.status, status);
        assert.equal(connectionStatus(e), 'invalid-token');
        return true;
      });
    }
  });

  it('404 means the portal host is wrong', async () => {
    const client = createBynderClient({ portal: PORTAL, token: 't', fetch: fakeFetch([{ status: 404, body: {} }]) });
    await assert.rejects(client.search(), (e) => {
      assert.equal(e.code, 'notfound');
      assert.equal(e.status, 404);
      assert.equal(connectionStatus(e), 'unreachable');
      return true;
    });
  });

  it('a network failure (offline, CORS or CSP block) means the portal is unreachable', async () => {
    const client = createBynderClient({ portal: PORTAL, token: 't', fetch: fakeFetch([new TypeError('Failed to fetch')]) });
    await assert.rejects(client.search(), (e) => {
      assert.equal(e.code, 'network');
      assert.equal(connectionStatus(e), 'unreachable');
      return true;
    });
  });

  it('times out instead of waiting forever', async () => {
    const hang = (url, { signal }) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    });
    const client = createBynderClient({ portal: PORTAL, token: 't', fetch: hang, timeout: 10 });
    await assert.rejects(client.search(), (e) => e.code === 'timeout');
  });

  it('rate limits, server errors and unreadable bodies become readable errors', async () => {
    const rate = createBynderClient({ portal: PORTAL, token: 't', fetch: fakeFetch([{ status: 429 }]) });
    await assert.rejects(rate.search(), (e) => e.code === 'rate');
    const server = createBynderClient({ portal: PORTAL, token: 't', fetch: fakeFetch([{ status: 500 }]) });
    await assert.rejects(server.search(), (e) => e.code === 'failed' && /500/.test(e.message));
    const notArray = createBynderClient({ portal: PORTAL, token: 't', fetch: fakeFetch([{ body: { media: [] } }]) });
    await assert.rejects(notArray.search(), (e) => e.code === 'failed');
    const badJson = createBynderClient({ portal: PORTAL, token: 't', fetch: fakeFetch([{ invalidJson: true }]) });
    await assert.rejects(badJson.search(), (e) => e.code === 'failed');
    assert.equal(connectionStatus(null), 'connected');
  });
});
