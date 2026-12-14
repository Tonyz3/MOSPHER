import { expect, test } from '@playwright/test';
import { draftPayload, signUp, uniqueEmail } from './helpers';

/**
 * Application-level ownership isolation.
 *
 * The Supabase RLS policies are checked by the database verification script;
 * this test proves the API layer filters by the authenticated owner even when
 * the caller knows the record id. It runs against the isolated local backend.
 */

test.skip(
  Boolean(process.env.E2E_BASE_URL),
  'Ownership flow uses the isolated local backend; database RLS is verified separately.',
);

test('one creator cannot read, edit or delete another creator’s draft', async ({ browser }) => {
  const ownerContext = await browser.newContext();
  const owner = await ownerContext.newPage();
  await signUp(owner, { name: 'E2E Owner', email: uniqueEmail('e2e-owner') });

  const created = await owner.request.post('/api/studio/articles', {
    data: draftPayload('owner'),
  });
  expect(created.status()).toBe(201);
  const { article } = (await created.json()) as { article: { id: string; slug: string } };
  expect(article.id).toBeTruthy();

  const ownRead = await owner.request.get(`/api/studio/articles/${article.id}`);
  expect(ownRead.status()).toBe(200);

  const otherContext = await browser.newContext();
  const other = await otherContext.newPage();
  await signUp(other, { name: 'E2E Other', email: uniqueEmail('e2e-other') });

  const crossRead = await other.request.get(`/api/studio/articles/${article.id}`);
  expect([403, 404]).toContain(crossRead.status());

  const crossPatch = await other.request.patch(`/api/studio/articles/${article.id}`, {
    data: draftPayload('other'),
  });
  expect([403, 404]).toContain(crossPatch.status());

  const crossDelete = await other.request.delete(`/api/studio/articles/${article.id}`);
  expect([403, 404]).toContain(crossDelete.status());

  const stillThere = await owner.request.get(`/api/studio/articles/${article.id}`);
  expect(stillThere.status()).toBe(200);

  const cleanup = await owner.request.delete(`/api/studio/articles/${article.id}`);
  expect(cleanup.status()).toBe(200);

  await ownerContext.close();
  await otherContext.close();
});
