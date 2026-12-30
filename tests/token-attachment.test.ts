import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, it } from 'node:test';
import { tokenUpsertPayload } from '@/lib/publishing/token-payload';

const token = {
  mint: '4c6hKXLibuwvP1MnPmJ3518pJRGwPXoSLUKsYyPoWXM2',
  name: 'MOSPHER Devnet Test',
  symbol: 'MSPHTEST',
  coingeckoId: 'solana',
  decimals: 6,
  program: 'spl-token' as const,
  metadataSource: 'metaplex' as const,
  cluster: 'devnet' as const,
  verifiedAt: '2026-12-13T00:00:00.000Z',
};

describe('token attachment payload', () => {
  it('writes the CoinGecko id that was verified against the mint', () => {
    const payload = tokenUpsertPayload(token);
    assert.equal(payload.coingecko_id, 'solana');
    assert.equal(payload.mint_address, token.mint);
    assert.equal(payload.source, 'mospher-verified');
  });

  it('stores null rather than inventing an id', () => {
    const payload = tokenUpsertPayload({ ...token, coingeckoId: undefined });
    assert.equal(payload.coingecko_id, null);
  });

  it('keeps the migration additive and present', async () => {
    const sql = await readFile(
      path.join(
        process.cwd(),
        'supabase',
        'migrations',
        '20261210120000_token_coingecko_id.sql',
      ),
      'utf8',
    );
    assert.match(sql, /add column if not exists coingecko_id text/i);
    assert.doesNotMatch(sql, /drop\s+(table|column)/i);
  });

  it('adds token creator attribution without conflating publication ownership', async () => {
    const sql = await readFile(
      path.join(process.cwd(), 'supabase', 'migrations', '20261230120000_token_creator_attribution.sql'),
      'utf8',
    );
    assert.match(sql, /add column if not exists creator_id uuid references public\.profiles\(id\)/i);
    assert.match(sql, /on delete set null/i);
    assert.doesNotMatch(sql, /update public\.publications|set creator_id/i);
  });

  it('makes the schema verifier check the column contract', async () => {
    const script = await readFile(
      path.join(process.cwd(), 'scripts', 'check-supabase-schema.mjs'),
      'utf8',
    );
    assert.match(script, /coingecko_id/);
    assert.match(script, /tokens creator and metadata column contract/);
  });

  it('keeps the route verifying the id before attach', async () => {
    const route = await readFile(
      path.join(process.cwd(), 'app', 'api', 'studio', 'articles', '[id]', 'tokens', 'route.ts'),
      'utf8',
    );
    assert.match(route, /coinGeckoIdMatchesMint\(suppliedId, token\.mint\)/);
  });
});

describe('public profile privacy contract', () => {
  it('revokes table SELECT and grants only non-wallet columns', async () => {
    const sql = await readFile(
      path.join(
        process.cwd(),
        'supabase',
        'migrations',
        '20261214090000_profile_private_wallet.sql',
      ),
      'utf8',
    );
    assert.match(sql, /revoke select on public\.profiles from anon, authenticated/i);
    assert.match(sql, /grant select \(/i);
    assert.doesNotMatch(
      sql.slice(sql.indexOf('grant select ('), sql.indexOf(') on public.profiles')),
      /wallet_address/,
    );
    assert.match(sql, /function public\.own_wallet/i);
  });
});
