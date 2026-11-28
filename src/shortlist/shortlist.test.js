import { describe, it, expect, vi } from 'vitest';
import { createShortlistClient } from './client.js';
import { createShortlistStore } from './shortlist.js';
import { createDemoTransport } from './demo-transport.js';

const university = (id, saved) => ({ id, name: id, saved });
const response = (body, status = 200) => new Response(JSON.stringify(body), { status });
function fixture() {
  const data = new Map();
  const storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  const mode = { failure: 'none', signedOut: false, delay: 0 };
  const events = [];
  const transport = createDemoTransport({ storage, settings: () => ({ ...mode }), onRequest: e => events.push({ ...e }) });
  return { storage, mode, events, transport, store: createShortlistStore(createShortlistClient(transport)) };
}

describe('shortlist HTTP contract and public state', () => {
  it('reads a returning student’s shortlist and deduplicates university IDs', async () => {
    const transport = vi.fn(async () => response({ universities: [university('one', true), university('one', true)] }));
    const store = createShortlistStore(createShortlistClient(transport));
    await store.load();
    expect(store.universities).toHaveLength(1);
    expect(transport).toHaveBeenCalledWith('/api/shortlist', expect.objectContaining({ method: 'GET', credentials: 'same-origin' }));
  });
  it('sends the agreed demo save payload and accepts only the returned saved state', async () => {
    const transport = vi.fn(async () => response({ university: university('a/b', true) }));
    await createShortlistClient(transport).save('a/b');
    expect(transport).toHaveBeenCalledWith('/api/shortlist/a%2Fb', expect.objectContaining({ method: 'PUT', body: '{"university_id":"a/b"}', headers: { Accept: 'application/json', 'Content-Type': 'application/json' } }));
  });
  it('unsaves only the shortlist relationship with no destructive payload', async () => {
    const transport = vi.fn(async () => response({ university: university('one', false) }));
    await createShortlistClient(transport).unsave('one');
    expect(transport).toHaveBeenCalledWith('/api/shortlist/one', expect.objectContaining({ method: 'DELETE' }));
    expect(transport.mock.calls[0][1]).not.toHaveProperty('body');
  });
  it('keeps confirmed state while pending and suppresses repeated saves', async () => {
    let finish;
    const transport = vi.fn(() => new Promise(resolve => { finish = resolve; }));
    const store = createShortlistStore(createShortlistClient(transport));
    const pending = store.toggle('one');
    expect(store.isPending('one')).toBe(true);
    expect(store.isSaved('one')).toBe(false);
    await store.toggle('one');
    expect(transport).toHaveBeenCalledTimes(1);
    finish(response({ university: university('one', true) }));
    await pending;
    expect(store.isSaved('one')).toBe(true);
    expect(store.isPending('one')).toBe(false);
  });
  it.each([401, 500])('preserves saved state after failed removal (%s)', async status => {
    const f = fixture();
    await f.store.load();
    f.mode.failure = String(status);
    await expect(f.store.toggle('north-coast')).rejects.toMatchObject({ status });
    expect(f.store.isSaved('north-coast')).toBe(true);
    expect(f.store.isPending('north-coast')).toBe(false);
  });
  it('reports unauthenticated reads', async () => {
    const f = fixture(); f.mode.signedOut = true;
    await expect(f.store.load()).rejects.toThrow('Sign in');
  });
  it('supports retry after network failure without inventing a successful save', async () => {
    const f = fixture(); await f.store.load(); f.mode.failure = 'network';
    await expect(f.store.toggle('riverbend')).rejects.toThrow('Connection interrupted');
    expect(f.store.isSaved('riverbend')).toBe(false);
    f.mode.failure = 'none'; await f.store.toggle('riverbend');
    expect(f.store.isSaved('riverbend')).toBe(true);
  });
  it('returns demo saves on a new visit and removes them only after successful unsave', async () => {
    const f = fixture(); await f.store.load(); await f.store.toggle('riverbend');
    const returning = createShortlistStore(createShortlistClient(createDemoTransport({ storage: f.storage, settings: () => f.mode })));
    await returning.load(); expect(returning.isSaved('riverbend')).toBe(true);
    await returning.toggle('riverbend'); await f.store.load();
    expect(f.store.isSaved('riverbend')).toBe(false);
  });
  it.each([
    {}, { university: university('wrong', true) }, { university: university('one', false) },
  ])('rejects malformed or mismatched successful mutation responses: %j', async body => {
    const store = createShortlistStore(createShortlistClient(async () => response(body)));
    await expect(store.toggle('one')).rejects.toThrow('incomplete');
    expect(store.isSaved('one')).toBe(false);
  });
  it('rejects invalid read data', async () => {
    await expect(createShortlistClient(async () => response({ universities: [{}] })).list()).rejects.toThrow('incomplete');
  });
  it('uses actual HTTP by default and never switches to fixtures on a server error', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(response({}, 500));
    try {
      await expect(createShortlistClient().list()).rejects.toMatchObject({ status: 500 });
      expect(fetch).toHaveBeenCalledTimes(1);
    } finally { fetch.mockRestore(); }
  });
});
