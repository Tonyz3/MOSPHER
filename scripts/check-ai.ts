import { publicAiStatus } from '@/lib/ai/config';
import { resolveProvider } from '@/lib/ai/provider';

/**
 * Optional live AI provider check. Never prints a key, base URL or prompt.
 *
 *   npm run ai:verify
 *
 * Exit codes: 0 = provider answered; 2 = not configured (deterministic
 * fallback will be used); 1 = configured but the request failed.
 */
const main = async () => {
  const status = publicAiStatus();
  if (!status.configured) {
    console.log('AI provider: not configured. Deterministic fallback is active.');
    if (status.configurationError) console.log(`Configuration: ${status.configurationError}`);
    process.exitCode = 2;
    return;
  }

  const provider = resolveProvider();
  if (!provider) {
    console.log('AI provider: configuration resolved but no usable adapter was returned.');
    process.exitCode = 2;
    return;
  }

  const startedAt = Date.now();
  const completion = await provider.complete({
    system: 'You are a MOSPHER configuration check. Reply with the single word OK.',
    prompt: 'Reply with OK.',
    maxOutputTokens: 16,
    temperature: 0,
  });
  const elapsed = Date.now() - startedAt;

  console.log(`AI provider reachable: ${provider.id} / ${provider.model} (${elapsed} ms).`);
  console.log(`Response: ${completion.text.trim().slice(0, 40)}`);
  if (completion.usage) console.log(`Usage: ${JSON.stringify(completion.usage)}`);
};

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'unknown error';
  console.error(`AI verification failed: ${message}`);
  process.exitCode = 1;
});
