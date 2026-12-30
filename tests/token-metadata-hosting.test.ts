import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildTokenMetadata,
  hostTokenMetadata,
  imageExtension,
  type StorageUploader,
} from '@/lib/solana/token-metadata-hosting';
import { validateMetadataUri } from '@/lib/solana/metadata-uri';

const png = () => new Blob([new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0,0,0,0])], { type: 'image/png' }) as Blob & { type: string };

const uploader = () => {
  const files = new Map<string, { body: Blob | Uint8Array; options: { contentType: string; upsert: false } }>();
  const storage: StorageUploader = {
    async upload(path, body, options) {
      if (files.has(path)) return { error: { message: 'duplicate' } };
      files.set(path, { body, options });
      return { error: null };
    },
    getPublicUrl(path) { return { data: { publicUrl: `https://project.supabase.co/storage/v1/object/public/token-metadata/${path}` } }; },
  };
  return { storage, files };
};

const base = { name: 'Mosph Token', symbol: 'MOSPH', description: 'A token for a publication community.', externalUrl: 'https://mospher.news' };

describe('automatic token metadata hosting', () => {
  it('generates Metaplex compatible standalone and publication metadata', () => {
    assert.deepEqual(buildTokenMetadata({ ...base, imageUrl: 'https://cdn.example/logo.png' }), {
      name: base.name, symbol: base.symbol, description: base.description,
      image: 'https://cdn.example/logo.png', external_url: base.externalUrl,
    });
    const linked = buildTokenMetadata({ ...base, imageUrl: 'https://cdn.example/logo.png', publication: { title: 'Story', url: 'https://mospher.news/news/story' } });
    assert.equal(linked.attributes?.[0].value, 'Story');
    assert.equal(linked.attributes?.[1].value, 'https://mospher.news/news/story');
  });

  it('uploads image and JSON with exact MIME types and unique non-overwriting paths', async () => {
    const { storage, files } = uploader();
    const first = await hostTokenMetadata({ ...base, imageFile: png() }, storage);
    const second = await hostTokenMetadata({ ...base, imageFile: png() }, storage);
    assert.notEqual(first.metadataUri, second.metadataUri);
    assert.equal([...files.values()].filter((file) => file.options.contentType === 'image/png').length, 2);
    const json = [...files.values()].find((file) => file.options.contentType === 'application/json');
    assert.ok(json);
    assert.equal(json.options.upsert, false);
    assert.equal((json.body as Blob).type, 'application/json');
    assert.equal(JSON.parse(await (json.body as Blob).text()).image, first.imageUrl);
  });

  it('serves the uploaded JSON from its public HTTPS URL and validates the referenced logo', async () => {
    const { storage } = uploader();
    const hosted = await hostTokenMetadata({ ...base, imageFile: png() }, storage);
    const verified = await validateMetadataUri(
      { uri: hosted.metadataUri, name: base.name, symbol: base.symbol },
      {
        requireApplicationJson: true,
        fetchImpl: async (input) => String(input) === hosted.metadataUri
          ? new Response(JSON.stringify(hosted.document), { status: 200, headers: { 'content-type': 'application/json' } })
          : new Response('image', { status: 200, headers: { 'content-type': 'image/png' } }),
      },
    );
    assert.equal(verified.ok, true, verified.blockers.join(' '));
    assert.equal(verified.document?.image, hosted.imageUrl);
  });

  it('rejects invalid name, symbol, description, image and overlong URI', async () => {
    assert.throws(() => buildTokenMetadata({ ...base, name: 'n'.repeat(33), imageUrl: 'https://cdn.example/x.png' }), /Metaplex/);
    assert.throws(() => buildTokenMetadata({ ...base, symbol: 's'.repeat(11), imageUrl: 'https://cdn.example/x.png' }), /Metaplex/);
    assert.throws(() => buildTokenMetadata({ ...base, description: '', imageUrl: 'https://cdn.example/x.png' }), /description/);
    assert.equal(imageExtension('text/html'), null);
    const storage: StorageUploader = { async upload() { return { error: null }; }, getPublicUrl() { return { data: { publicUrl: `https://x.test/${'a'.repeat(210)}` } }; } };
    await assert.rejects(hostTokenMetadata({ ...base, imageUrl: 'https://cdn.example/x.png' }, storage), /URI is/);
  });

  it('stops on a failed upload and rejects spoofed image bytes', async () => {
    const failing: StorageUploader = { async upload() { return { error: { message: 'storage down' } }; }, getPublicUrl() { return { data: { publicUrl: 'https://x.test/x' } }; } };
    await assert.rejects(hostTokenMetadata({ ...base, imageFile: png() }, failing), /upload the token logo/);
    const spoofed = new Blob(['not a png'], { type: 'image/png' }) as Blob & { type: string };
    await assert.rejects(hostTokenMetadata({ ...base, imageFile: spoofed }, uploader().storage), /does not match/);
  });
});
