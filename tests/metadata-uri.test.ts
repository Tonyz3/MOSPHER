import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateMetadataUri, type MetadataFetch } from '@/lib/solana/metadata-uri';

const uri = 'https://metadata.example/token.json';

const respond = (body: unknown, status = 200, contentType = 'application/json') =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': contentType } });

const fetchWith = (response: Response | (() => Promise<Response>)): MetadataFetch => async (input) => {
  if (String(input).endsWith('/logo.png')) return new Response('image', { headers: { 'content-type': 'image/png' } });
  return typeof response === 'function' ? response() : response;
};

const document = {
  name: 'MOSPHER Notes',
  symbol: 'NOTE',
  description: 'A test token.',
  image: 'https://metadata.example/logo.png',
};

const check = (overrides: Partial<{ name: string; symbol: string; uri: string }> = {}, fetchImpl?: MetadataFetch) =>
  validateMetadataUri(
    { name: 'MOSPHER Notes', symbol: 'NOTE', uri, ...overrides },
    { fetchImpl: fetchImpl ?? fetchWith(respond(document)), timeoutMs: 1_000 },
  );

describe('metadata URI validation', () => {
  it('accepts a reachable JSON document whose name, symbol and image match', async () => {
    const result = await check();
    assert.equal(result.ok, true, result.blockers.join(' '));
    assert.equal(result.document?.symbol, 'NOTE');
  });

  it('matches the symbol case-insensitively but the name exactly', async () => {
    const lower = await check({ symbol: 'note' });
    assert.equal(lower.ok, true);

    const mismatch = await check({ name: 'Another Token' });
    assert.equal(mismatch.ok, false);
    assert.match(mismatch.blockers.join(' '), /does not match the token name/);
  });

  it('rejects a document that describes a different symbol', async () => {
    const result = await check({ symbol: 'OTHER' });
    assert.equal(result.ok, false);
    assert.match(result.blockers.join(' '), /does not match the token symbol/);
  });

  it('requires a usable image reference', async () => {
    for (const image of [undefined, '', 'data:image/png;base64,abc', '/logo.png', 'http://x/y.png']) {
      const result = await check({}, fetchWith(respond({ ...document, image })));
      assert.equal(result.ok, false, `image ${String(image)} should fail`);
      assert.match(result.blockers.join(' '), /needs an image/);
    }
    const ipfs = await check({}, fetchWith(respond({ ...document, image: 'ipfs://bafybeigdyr' })));
    assert.equal(ipfs.ok, true);
  });

  it('rejects unreachable, non-2xx, non-JSON and invalid JSON responses', async () => {
    const unreachable = await check({}, async () => {
      throw new Error('network down');
    });
    assert.match(unreachable.blockers.join(' '), /could not be reached/);

    const missing = await check({}, fetchWith(new Response('not found', { status: 404 })));
    assert.match(missing.blockers.join(' '), /HTTP 404/);

    const html = await check({}, fetchWith(respond({ ...document }, 200, 'text/html')));
    assert.match(html.blockers.join(' '), /must return JSON/);
    const ldJson = await check({}, fetchWith(respond(document, 200, 'application/ld+json')));
    assert.equal(ldJson.ok, true);
    const strictLdJson = await validateMetadataUri(
      { name: 'MOSPHER Notes', symbol: 'NOTE', uri },
      { fetchImpl: fetchWith(respond(document, 200, 'application/ld+json')), requireApplicationJson: true },
    );
    assert.match(strictLdJson.blockers.join(' '), /must return JSON/);

    const invalid = await check({}, fetchWith(new Response('{oops', { headers: { 'content-type': 'application/json' } })));
    assert.match(invalid.blockers.join(' '), /valid JSON/);
  });

  it('never fetches a private or non-HTTPS host', async () => {
    let called = false;
    const fetchImpl: MetadataFetch = async (input) => {
      called = true;
      return String(input).endsWith('.png')
        ? new Response('image', { headers: { 'content-type': 'image/png' } })
        : respond(document);
    };

    for (const candidate of [
      'http://metadata.example/token.json',
      'https://localhost/token.json',
      'https://127.0.0.1/token.json',
      'https://192.168.1.10/token.json',
      'https://172.20.0.1/token.json',
      'https://169.254.169.254/latest/meta-data',
      'https://100.64.1.1/token.json',
      'https://198.18.0.1/token.json',
    ]) {
      const result = await check({ uri: candidate }, fetchImpl);
      assert.equal(result.ok, false, candidate);
    }
    assert.equal(called, false);
  });

  it('refuses a public hostname that resolves to a private address', async () => {
    let called = false;
    const fetchImpl: MetadataFetch = async () => {
      called = true;
      return respond(document);
    };
    const result = await validateMetadataUri(
      { name: 'MOSPHER Notes', symbol: 'NOTE', uri },
      { fetchImpl, resolveHost: async () => ['10.0.0.7'], timeoutMs: 1_000 },
    );
    assert.equal(result.ok, false);
    assert.match(result.blockers.join(' '), /public host/);
    assert.equal(called, false);
  });

  it('does not follow redirects', async () => {
    let captured: RequestInit | undefined;
    const fetchImpl: MetadataFetch = async (_input, init) => {
      if (init?.headers && (init.headers as Record<string, string>).accept === 'image/*') {
        return new Response('image', { headers: { 'content-type': 'image/png' } });
      }
      captured = init;
      return respond(document);
    };
    const result = await check({}, fetchImpl);
    assert.equal(result.ok, true);
    assert.equal(captured?.redirect, 'error');
  });

  it('rejects a missing or non-image logo even when the metadata JSON is valid', async () => {
    const missingLogo: MetadataFetch = async (input) => String(input).endsWith('.png')
      ? new Response('missing', { status: 404, headers: { 'content-type': 'text/plain' } })
      : respond(document);
    const result = await check({}, missingLogo);
    assert.match(result.blockers.join(' '), /token image returned HTTP 404/);
    const htmlLogo: MetadataFetch = async (input) => String(input).endsWith('.png')
      ? new Response('<html/>', { headers: { 'content-type': 'text/html' } })
      : respond(document);
    const html = await check({}, htmlLogo);
    assert.match(html.blockers.join(' '), /image content type/);
  });

  it('rejects a document above 64 KB even without a content-length header', async () => {
    const chunk = new TextEncoder().encode('x'.repeat(16 * 1024));
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let index = 0; index < 6; index += 1) controller.enqueue(chunk);
        controller.close();
      },
    });
    const response = new Response(body, { headers: { 'content-type': 'application/json' } });
    const result = await check({}, fetchWith(response));
    assert.equal(result.ok, false);
    assert.match(result.blockers.join(' '), /larger than 64 KB/);
  });
});
