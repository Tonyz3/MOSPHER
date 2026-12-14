import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addressExplorerLabel,
  clusterFromWalletChain,
  clusterLabel,
  describeWalletError,
  explorerAddressUrl,
  explorerTransactionUrl,
  isMobileUserAgent,
  isWalletAddress,
  shortenAddress,
  shortenSignature,
  walletBrowseDeepLink,
  walletInstallUrl,
  walletNetworkMatches,
} from '@/lib/solana/wallet-utils';

const ADDRESS = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';
const SIGNATURE = '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW';

test('shortening keeps the first and last characters and never hides a short value', () => {
  assert.equal(shortenAddress(ADDRESS), '4zMM…ncDU');
  assert.equal(shortenAddress('abc'), 'abc');
  assert.equal(shortenAddress(ADDRESS, 6, 6), '4zMMC9…JDncDU');
  assert.equal(shortenSignature(SIGNATURE), '5VERv8NM…diSZkQUW');
});

test('wallet chains map to the app cluster and mismatches are explicit', () => {
  assert.equal(clusterFromWalletChain('solana:devnet'), 'devnet');
  assert.equal(clusterFromWalletChain('solana:testnet'), 'testnet');
  assert.equal(clusterFromWalletChain('solana:mainnet'), 'mainnet-beta');
  assert.equal(clusterFromWalletChain('mainnet-beta'), 'mainnet-beta');
  assert.equal(clusterFromWalletChain('unknown'), null);
  assert.equal(clusterFromWalletChain(undefined), null);

  assert.equal(walletNetworkMatches('solana:devnet', 'devnet'), true);
  assert.equal(walletNetworkMatches('solana:mainnet', 'devnet'), false);
  assert.equal(walletNetworkMatches(undefined, 'devnet'), null);
  assert.equal(clusterLabel('mainnet-beta'), 'Mainnet');
  assert.equal(clusterLabel('devnet'), 'Devnet');
});

test('explorer links carry the right cluster suffix', () => {
  assert.equal(
    explorerTransactionUrl(SIGNATURE, 'devnet'),
    `https://explorer.solana.com/tx/${SIGNATURE}?cluster=devnet`,
  );
  assert.equal(
    explorerAddressUrl(ADDRESS, 'mainnet-beta'),
    `https://explorer.solana.com/address/${ADDRESS}`,
  );
  assert.equal(addressExplorerLabel(ADDRESS, 'devnet'), '4zMM…ncDU on Devnet');
});

test('mobile detection is limited to mobile browsers', () => {
  assert.equal(
    isMobileUserAgent(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
    ),
    true,
  );
  assert.equal(
    isMobileUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36'),
    false,
  );
});

test('install and browse links are only produced for known wallets', () => {
  assert.equal(walletInstallUrl('phantom'), 'https://phantom.app/download');
  assert.equal(walletInstallUrl('unknown'), null);
  const page = 'https://mospher.example/studio/profile?x=1';
  assert.equal(
    walletBrowseDeepLink('phantom', page),
    `https://phantom.app/ul/browse/${encodeURIComponent(page)}`,
  );
  assert.match(walletBrowseDeepLink('solflare', page) ?? '', /solflare\.com\/ul\/v1\/browse\//);
  assert.match(walletBrowseDeepLink('backpack', page) ?? '', /backpack\.app\/ul\/browse\//);
  assert.equal(walletBrowseDeepLink('unknown', page), null);
});

test('wallet errors become actionable text without leaking raw internals', () => {
  assert.match(describeWalletError(new Error('User rejected the request.')), /cancelled/);
  assert.match(describeWalletError({ code: 4001, message: 'denied' }), /cancelled/);
  assert.match(describeWalletError(new Error('Wallet not installed')), /not available/);
  assert.match(describeWalletError(new Error('Wallet is locked')), /Unlock/);
  assert.match(describeWalletError(new Error('insufficient lamports')), /enough SOL or USDC/);
  assert.match(
    describeWalletError(new Error('does not support signAndSendTransaction')),
    /does not support this action/,
  );
  assert.equal(describeWalletError(new Error('boom')), 'boom');
  assert.match(describeWalletError({}), /failed/);
});

test('only canonical 32-byte base58 addresses are accepted as wallet addresses', () => {
  assert.equal(isWalletAddress(ADDRESS), true);
  assert.equal(isWalletAddress('not-a-wallet'), false);
  assert.equal(isWalletAddress(''), false);
  assert.equal(isWalletAddress(null), false);
});
