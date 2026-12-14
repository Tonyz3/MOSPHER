import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

/**
 * Supabase-backed editorial persistence and RLS proof.
 *
 * This suite is skipped unless a dedicated staging environment is supplied. It
 * refuses to run without E2E_SUPABASE_ALLOW_WRITE=true so it can never be
 * pointed at production by accident. It uses one published story supplied by
 * the operator and restores or removes only the row it touched.
 *
 * Required environment (names only, never committed):
 *   E2E_BASE_URL                     staging app URL
 *   E2E_SUPABASE_URL                 staging project URL
 *   E2E_SUPABASE_ANON_KEY            public anon key
 *   E2E_SUPABASE_SERVICE_ROLE_KEY    server-only service role key
 *   E2E_SUPABASE_EDITOR_EMAIL        an editor account
 *   E2E_SUPABASE_EDITOR_PASSWORD     that account's password
 *   E2E_SUPABASE_PICK_SLUG           a currently published, non-sponsored slug
 *   E2E_SUPABASE_ALLOW_WRITE=true    explicit write permission
 */

const required = [
  'E2E_BASE_URL',
  'E2E_SUPABASE_URL',
  'E2E_SUPABASE_ANON_KEY',
  'E2E_SUPABASE_SERVICE_ROLE_KEY',
  'E2E_SUPABASE_EDITOR_EMAIL',
  'E2E_SUPABASE_EDITOR_PASSWORD',
  'E2E_SUPABASE_PICK_SLUG',
];

const missing = required.filter((name) => !process.env[name]?.trim());

test.skip(
  missing.length > 0 || process.env.E2E_SUPABASE_ALLOW_WRITE !== 'true',
  `Supabase-backed editorial suite not configured${
    missing.length ? ` (missing: ${missing.join(', ')})` : ''
  }${process.env.E2E_SUPABASE_ALLOW_WRITE !== 'true' ? ' (E2E_SUPABASE_ALLOW_WRITE!=true)' : ''}`,
);

test('editorial picks persist in Supabase, appear publicly, and are removed', async ({
  page,
}) => {
  const url = process.env.E2E_SUPABASE_URL!;
  const anonKey = process.env.E2E_SUPABASE_ANON_KEY!;
  const serviceKey = process.env.E2E_SUPABASE_SERVICE_ROLE_KEY!;
  const slug = process.env.E2E_SUPABASE_PICK_SLUG!;
  const marker = `E2E supabase note ${Date.now()}`;

  const service = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const anon = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const table = await service.from('editorial_picks').select('id').limit(1);
  expect(
    table.error,
    'editorial_picks must exist; apply 20261204120000_discovery_editorial.sql first',
  ).toBeNull();

  // RLS: a browser-key insert must be refused. Use a real profile id so a
  // foreign-key violation cannot be mistaken for the RLS refusal, and delete
  // the probe first in case a misconfigured policy lets it through.
  const { data: profile, error: profileError } = await service
    .from('profiles')
    .select('id')
    .limit(1)
    .maybeSingle();
  expect(profileError).toBeNull();
  expect(profile?.id, 'a profile row is required to prove the RLS refusal').toBeTruthy();

  const probeSlug = `e2e-rls-probe-${Date.now()}`;
  const anonymousWrite = await anon.from('editorial_picks').insert({
    slug: probeSlug,
    note: 'must be refused by RLS',
    position: 0,
    active: true,
    created_by: profile!.id,
  });
  await service.from('editorial_picks').delete().eq('slug', probeSlug);
  expect(
    anonymousWrite.error,
    'anon insert must be refused by RLS/no policy',
  ).not.toBeNull();

  const anonRead = await anon
    .from('editorial_picks')
    .select('id, slug, note, active')
    .eq('slug', slug);
  if (!anonRead.error) {
    expect(anonRead.data ?? []).toHaveLength(0);
  }

  const { data: before } = await service
    .from('editorial_picks')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();

  let touched = false;
  try {
    // Authenticate as the editor through the real UI.
    await page.goto('/login');
    await page.locator('#auth-email').fill(process.env.E2E_SUPABASE_EDITOR_EMAIL!);
    await page.locator('#auth-password').fill(process.env.E2E_SUPABASE_EDITOR_PASSWORD!);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL(/\/studio$/, { timeout: 30_000 });

    await page.goto('/studio/editorial');
    await expect(page.getByRole('heading', { name: 'Editorial picks' })).toBeVisible();
    await page.locator('#pick-slug').selectOption(slug);
    const optionText =
      (await page.locator(`#pick-slug option[value="${slug}"]`).textContent()) ?? '';
    const title = optionText.split(' · ').slice(1).join(' · ').trim() || slug;
    await page.locator('#pick-note').fill(marker);
    await page.locator('#pick-position').fill('0');
    await page.getByRole('button', { name: 'Save pick' }).click();
    touched = true;
    await expect(page.getByText(/Saved an editorial pick/)).toBeVisible();

    const saved = await service
      .from('editorial_picks')
      .select('*')
      .eq('slug', slug)
      .single();
    expect(saved.error).toBeNull();
    expect(saved.data?.note).toBe(marker);
    expect(saved.data?.active).toBe(true);

    // Public discovery and the homepage rail read the same row.
    await page.goto('/discover');
    await expect(page.getByText(marker).first()).toBeVisible();
    await page.goto('/');
    await expect(page.getByText(marker).first()).toBeVisible();

    // The service-role key must never appear in HTML, public API output or the
    // browser bundles loaded by the page.
    const html = await page.content();
    expect(html).not.toContain(serviceKey);
    const api = await page.request.get('/api/studio/editorial-picks');
    expect(api.status()).toBe(200);
    expect(await api.text()).not.toContain(serviceKey);
    const searchApi = await page.request.get('/api/search?q=solana');
    expect(searchApi.status()).toBe(200);
    expect(await searchApi.text()).not.toContain(serviceKey);

    const scripts = await page
      .locator('script[src]')
      .evaluateAll((nodes) =>
        nodes
          .map((node) => node.getAttribute('src'))
          .filter((src): src is string => Boolean(src))
          .slice(0, 25),
      );
    for (const src of scripts) {
      const asset = await page.request.get(src);
      if (asset.ok()) expect(await asset.text()).not.toContain(serviceKey);
    }

    // Remove through the manager.
    await page.goto('/studio/editorial');
    await page.getByRole('button', { name: `Remove pick for ${title}` }).click();
    await expect(page.getByText('Pick removed from the discovery board.')).toBeVisible();

    const after = await service
      .from('editorial_picks')
      .select('id, active')
      .eq('slug', slug)
      .maybeSingle();
    expect(after.error).toBeNull();
    expect(after.data?.active === true).toBe(false);

    await page.goto('/discover');
    await expect(page.getByText(marker)).toHaveCount(0);
    await page.goto('/');
    await expect(page.getByText(marker)).toHaveCount(0);
  } finally {
    if (touched) {
      if (before) {
        await service.from('editorial_picks').upsert(before, { onConflict: 'slug' });
      } else {
        await service.from('editorial_picks').delete().eq('slug', slug);
      }
    }
  }
});
