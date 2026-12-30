import { NextResponse } from 'next/server';
import { Connection, PublicKey } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, getMint } from '@solana/spl-token';
import { requireProfile } from '@/lib/publishing/auth';
import { getMyArticle } from '@/lib/publishing/articles';
import { supabaseServiceClient } from '@/lib/publishing/supabase';
import { PublishingError } from '@/lib/publishing/errors';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { DBC_PROGRAM_ID } from '@/lib/solana/dbc';
import { solanaCluster, solanaRpcUrl } from '@/lib/solana/config';
import { validateMetadataUri } from '@/lib/solana/metadata-uri';

export const runtime = 'nodejs';

/** Store creator attribution and optional publication linkage only after chain verification. */
export async function POST(request: Request) {
  try {
    const profile = await requireProfile();
    if (solanaCluster() !== 'devnet') throw new PublishingError('FORBIDDEN', 'Launch registration is restricted to Devnet.');
    const body = await readJson(request) as Record<string, unknown>;
    const mint = typeof body.mint === 'string' ? body.mint : '';
    const creator = typeof body.creator === 'string' ? body.creator : '';
    const signature = typeof body.signature === 'string' ? body.signature : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const symbol = typeof body.symbol === 'string' ? body.symbol.trim() : '';
    const metadataUri = typeof body.metadataUri === 'string' ? body.metadataUri.trim() : '';
    const publicationId = typeof body.publicationId === 'string' && body.publicationId ? body.publicationId : null;
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint) || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(creator) || !signature) {
      throw new PublishingError('VALIDATION', 'The launch confirmation is incomplete.', 422);
    }
    if (profile.walletAddress && profile.walletAddress !== creator) {
      throw new PublishingError('FORBIDDEN', 'The connected wallet does not match your verified profile wallet.', 403);
    }
    if (publicationId) await getMyArticle(publicationId);
    const metadata = await validateMetadataUri({ uri: metadataUri, name, symbol });
    if (!metadata.ok) throw new PublishingError('VALIDATION', metadata.blockers.join(' '), 422);

    const connection = new Connection(solanaRpcUrl(), 'confirmed');
    const confirmation = await connection.confirmTransaction(signature, 'confirmed');
    if (confirmation.value.err) throw new PublishingError('VALIDATION', 'The launch transaction failed on Devnet.');
    const transaction = await connection.getTransaction(signature, { commitment: 'confirmed', maxSupportedTransactionVersion: 0 });
    if (!transaction || transaction.meta?.err) throw new PublishingError('VALIDATION', 'The launch transaction is not confirmed successfully on Devnet.');
    const keys = transaction.transaction.message.getAccountKeys().staticAccountKeys.map((key) => key.toBase58());
    if (keys[0] !== creator || !keys.includes(mint) || !keys.includes(DBC_PROGRAM_ID)) {
      throw new PublishingError('FORBIDDEN', 'The confirmed transaction does not match this DBC launch.', 403);
    }
    const mintKey = new PublicKey(mint);
    const mintInfo = await getMint(connection, mintKey, 'confirmed', TOKEN_PROGRAM_ID);
    const service = supabaseServiceClient();
    const { data: existing } = await service.from('tokens').select('id,creator_id').eq('mint_address', mint).maybeSingle<{ id: string; creator_id: string | null }>();
    if (existing?.creator_id && existing.creator_id !== profile.id) {
      throw new PublishingError('FORBIDDEN', 'This mint is already registered to another creator.', 403);
    }
    const { data: token, error: tokenError } = await service.from('tokens').upsert({
      chain: 'solana', creator_id: profile.id, mint_address: mint, name,
      symbol, source: 'mospher-dbc-launch', decimals: mintInfo.decimals,
      program: 'spl-token', metadata_source: 'metaplex', cluster: 'devnet',
      verified_at: new Date().toISOString(),
    }, { onConflict: 'mint_address' }).select('id').single<{ id: string }>();
    if (tokenError || !token) throw new PublishingError('UPSTREAM', 'The confirmed token could not be recorded in MOSPHER.');
    if (publicationId) {
      const { error: linkError } = await service.from('publication_tokens').upsert({
        publication_id: publicationId, token_id: token.id, relationship: 'community-associated',
      }, { onConflict: 'publication_id,token_id' });
      if (linkError) throw new PublishingError('UPSTREAM', 'The token was recorded, but its publication link could not be saved.');
    }
    return NextResponse.json({ registered: true, mint, publicationId }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
