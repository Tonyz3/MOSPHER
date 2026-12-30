import assert from 'node:assert/strict';
import { it } from 'node:test';
import { readFileSync } from 'node:fs';

it('requires a MOSPHER session before parsing uploads or creating a service-role storage client', () => {
  const source = readFileSync(new URL('../app/api/solana/metadata/route.ts', import.meta.url), 'utf8');
  const auth = source.indexOf('await requireProfile()');
  const parse = source.indexOf('request.formData()');
  const storage = source.indexOf('supabaseServiceClient()');
  assert.ok(auth >= 0 && parse > auth && storage > parse);
  assert.match(source, /supabaseServiceClient\(\)\.storage\.from\(TOKEN_METADATA_BUCKET\)/);
});

it('keeps the existing DBC create endpoint URI-driven and its wallet/mint signer checks intact', () => {
  const route = readFileSync(new URL('../app/api/solana/dbc/create/route.ts', import.meta.url), 'utf8');
  const builder = readFileSync(new URL('../lib/solana/dbc.ts', import.meta.url), 'utf8');
  assert.match(route, /uri:\s*text\(payload\.uri\)/);
  assert.match(builder, /uri,\s*payer:\s*creator/);
  assert.match(builder, /checkSignerSet\(signerKeys, \[creator\.toBase58\(\), input\.baseMint\]\)/);
  assert.match(builder, /simulateTransaction/);
});

it('keeps publication linkage owner-scoped and token creator attribution independent', () => {
  const route = readFileSync(new URL('../app/api/solana/dbc/register/route.ts', import.meta.url), 'utf8');
  assert.match(route, /await getMyArticle\(publicationId\)/);
  assert.match(route, /creator_id:\s*profile\.id/);
  assert.match(route, /publication_tokens/);
});
