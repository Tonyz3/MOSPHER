import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { launchReadiness } from '@/lib/solana/launch-readiness';

/**
 * Launch readiness is a pure mapping so the UI cannot accidentally present a
 * preview form as an enabled launch. These tests pin the three states and the
 * defensive case where a malformed status claims creation without availability.
 */
describe('Meteora launch readiness', () => {
  it('treats a missing status as preview, never as enabled', () => {
    const readiness = launchReadiness(null);
    assert.equal(readiness.state, 'preview');
    assert.match(readiness.headline, /being prepared/i);
    assert.match(readiness.detail, /pending/i);
    assert.doesNotMatch(readiness.headline, /enabled/i);
  });

  it('shows preview when no PoolConfig passed policy', () => {
    const readiness = launchReadiness({ available: false, createEnabled: false });
    assert.equal(readiness.state, 'preview');
    assert.equal(readiness.label, 'Preview');
    assert.match(readiness.detail, /no token is created/i);
  });

  it('distinguishes a configuration-ready preview from an enabled launch', () => {
    const ready = launchReadiness({ available: true, createEnabled: false });
    assert.equal(ready.state, 'configuration-ready');
    assert.match(ready.detail, /switched off/i);

    const enabled = launchReadiness({ available: true, createEnabled: true, verified: true });
    assert.equal(enabled.state, 'launch-enabled');
    assert.equal(enabled.label, 'Launch enabled · verified');
    assert.match(enabled.detail, /your wallet signs/i);
  });

  it('does not claim launch is enabled from an inconsistent status', () => {
    const readiness = launchReadiness({ available: false, createEnabled: true });
    assert.equal(readiness.state, 'preview');
  });
});
