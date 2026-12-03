import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { PublishingError } from '@/lib/publishing/errors';
import { isSupabaseConfigured } from '@/lib/publishing/config';
import type { PaymentIntent, PaymentIntentStatus, VerifiedPayment } from '@/lib/solana/types';

/**
 * Payment intents and verified receipts are server-only state.
 *
 * In Supabase mode these reads/writes use the service-role key, never the
 * browser's session. The tables have row-level security enabled with *no*
 * authenticated policies, so a creator cannot insert a "verified" payment by
 * calling Supabase directly. In local mode the JSON file lives on the server.
 */

type LocalDatabase = {
  version: 1;
  intents: PaymentIntent[];
  payments: VerifiedPayment[];
};

const emptyDatabase = (): LocalDatabase => ({ version: 1, intents: [], payments: [] });

const dataDirectory = () =>
  process.env.MOSPHER_DATA_DIR
    ? path.resolve(process.env.MOSPHER_DATA_DIR)
    : path.join(process.cwd(), '.data');

const dataFile = () => path.join(dataDirectory(), 'solana-payments.json');

let queue: Promise<unknown> = Promise.resolve();

const normalise = (value: unknown): LocalDatabase => {
  if (!value || typeof value !== 'object') return emptyDatabase();
  const candidate = value as Partial<LocalDatabase>;
  return {
    version: 1,
    intents: Array.isArray(candidate.intents) ? candidate.intents : [],
    payments: Array.isArray(candidate.payments) ? candidate.payments : [],
  };
};

const readDatabase = async (): Promise<LocalDatabase> => {
  try {
    return normalise(JSON.parse(await readFile(dataFile(), 'utf8')));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return emptyDatabase();
    if (error instanceof SyntaxError) {
      throw new PublishingError(
        'UPSTREAM',
        'The local Solana payment store is corrupt. Remove .data/solana-payments.json before continuing.',
      );
    }
    throw error;
  }
};

const writeDatabase = async (database: LocalDatabase) => {
  await mkdir(dataDirectory(), { recursive: true });
  const temporary = `${dataFile()}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(database, null, 2)}\n`, 'utf8');
  await rename(temporary, dataFile());
};

const transact = <T>(
  work: (database: LocalDatabase) => Promise<{ result: T; commit?: boolean }>,
): Promise<T> => {
  const run = async () => {
    const database = await readDatabase();
    const { result, commit } = await work(database);
    if (commit) await writeDatabase(database);
    return result;
  };
  const next = queue.then(run, run);
  queue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
};

const serviceKey = () => process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';

const serviceClient = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const key = serviceKey();
  if (!url || !key) {
    throw new PublishingError(
      'CONFIGURATION',
      'Payment verification with Supabase requires the server-only SUPABASE_SERVICE_ROLE_KEY. Set it in the server environment; never expose it to the browser.',
    );
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
};

type IntentRow = {
  id: string;
  publication_id: string;
  creator_id: string;
  asset: PaymentIntent['asset'];
  amount: string | number;
  amount_base_units: string | number;
  decimals: number;
  cluster: PaymentIntent['cluster'];
  reference: string;
  wallet_address: string;
  treasury_address: string;
  memo: string;
  status: PaymentIntentStatus;
  created_at: string;
  expires_at: string;
  signature: string | null;
  payer_address: string | null;
  verified_at: string | null;
  failure_reason: string | null;
};

type PaymentRow = {
  id: string;
  intent_id: string;
  publication_id: string;
  creator_id: string;
  asset: PaymentIntent['asset'];
  amount: string | number;
  amount_base_units: string | number;
  cluster: PaymentIntent['cluster'];
  signature: string;
  payer_address: string;
  verified_at: string;
};

const intentFromRow = (row: IntentRow): PaymentIntent => ({
  id: row.id,
  articleId: row.publication_id,
  creatorId: row.creator_id,
  asset: row.asset,
  amount: String(row.amount),
  amountBaseUnits: String(row.amount_base_units),
  decimals: row.decimals,
  cluster: row.cluster,
  reference: row.reference,
  walletAddress: row.wallet_address,
  treasuryAddress: row.treasury_address,
  memo: row.memo,
  status: row.status,
  createdAt: row.created_at,
  expiresAt: row.expires_at,
  ...(row.signature ? { signature: row.signature } : {}),
  ...(row.payer_address ? { payerAddress: row.payer_address } : {}),
  ...(row.verified_at ? { verifiedAt: row.verified_at } : {}),
  ...(row.failure_reason ? { failureReason: row.failure_reason } : {}),
});

const paymentFromRow = (row: PaymentRow): VerifiedPayment => ({
  id: row.id,
  intentId: row.intent_id,
  articleId: row.publication_id,
  creatorId: row.creator_id,
  asset: row.asset,
  amount: String(row.amount),
  amountBaseUnits: String(row.amount_base_units),
  cluster: row.cluster,
  signature: row.signature,
  payerAddress: row.payer_address,
  verifiedAt: row.verified_at,
});

export const savePaymentIntent = async (intent: PaymentIntent): Promise<PaymentIntent> => {
  if (!isSupabaseConfigured()) {
    return transact(async (database) => {
      database.intents.push(intent);
      return { result: intent, commit: true };
    });
  }

  const client = serviceClient();
  const { data, error } = await client
    .from('publication_payment_intents')
    .insert({
      id: intent.id,
      publication_id: intent.articleId,
      creator_id: intent.creatorId,
      asset: intent.asset,
      amount: intent.amount,
      amount_base_units: intent.amountBaseUnits,
      decimals: intent.decimals,
      cluster: intent.cluster,
      reference: intent.reference,
      wallet_address: intent.walletAddress,
      treasury_address: intent.treasuryAddress,
      memo: intent.memo,
      status: intent.status,
      created_at: intent.createdAt,
      expires_at: intent.expiresAt,
    })
    .select('*')
    .single<IntentRow>();
  if (error || !data) {
    console.error('Supabase payment intent insert failed', error?.message);
    throw new PublishingError('UPSTREAM', 'Could not record the payment intent.');
  }
  return intentFromRow(data);
};

export const getPaymentIntent = async (
  intentId: string,
  creatorId: string,
): Promise<PaymentIntent | null> => {
  if (!isSupabaseConfigured()) {
    return transact(async (database) => ({
      result:
        database.intents.find(
          (intent) => intent.id === intentId && intent.creatorId === creatorId,
        ) ?? null,
    }));
  }
  const client = serviceClient();
  const { data, error } = await client
    .from('publication_payment_intents')
    .select('*')
    .eq('id', intentId)
    .eq('creator_id', creatorId)
    .maybeSingle<IntentRow>();
  if (error) {
    console.error('Supabase payment intent read failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not read the payment intent.');
  }
  return data ? intentFromRow(data) : null;
};

export const getVerifiedPayment = async (
  articleId: string,
  creatorId: string,
): Promise<VerifiedPayment | null> => {
  if (!isSupabaseConfigured()) {
    return transact(async (database) => ({
      result:
        [...database.payments]
          .filter(
            (payment) => payment.articleId === articleId && payment.creatorId === creatorId,
          )
          .sort(
            (left, right) =>
              new Date(right.verifiedAt).getTime() - new Date(left.verifiedAt).getTime(),
          )[0] ?? null,
    }));
  }
  const client = serviceClient();
  const { data, error } = await client
    .from('publication_payments')
    .select('*')
    .eq('publication_id', articleId)
    .eq('creator_id', creatorId)
    .order('verified_at', { ascending: false })
    .limit(1)
    .maybeSingle<PaymentRow>();
  if (error) {
    console.error('Supabase verified payment read failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not read the verified payment record.');
  }
  return data ? paymentFromRow(data) : null;
};

export const isSignatureUsed = async (signature: string): Promise<boolean> => {
  if (!isSupabaseConfigured()) {
    return transact(async (database) => ({
      result: database.payments.some((payment) => payment.signature === signature),
    }));
  }
  const client = serviceClient();
  const { data, error } = await client
    .from('publication_payments')
    .select('id')
    .eq('signature', signature)
    .maybeSingle<{ id: string }>();
  if (error) {
    console.error('Supabase payment signature lookup failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not check the transaction signature.');
  }
  return Boolean(data);
};

export const markIntentVerified = async (input: {
  intentId: string;
  creatorId: string;
  signature: string;
  payerAddress: string;
}): Promise<{ intent: PaymentIntent; payment: VerifiedPayment }> => {
  if (!isSupabaseConfigured()) {
    return transact(async (database) => {
      const intent = database.intents.find(
        (entry) => entry.id === input.intentId && entry.creatorId === input.creatorId,
      );
      if (!intent) throw new PublishingError('NOT_FOUND', 'That payment intent no longer exists.');

      const existing = database.payments.find(
        (payment) => payment.intentId === intent.id,
      );
      if (existing) {
        if (existing.signature !== input.signature) {
          throw new PublishingError(
            'CONFLICT',
            'This intent was already settled by a different transaction.',
          );
        }
        return { result: { intent, payment: existing } };
      }
      if (database.payments.some((payment) => payment.signature === input.signature)) {
        throw new PublishingError(
          'CONFLICT',
          'That transaction signature has already been used for another payment.',
        );
      }
      if (intent.status !== 'pending') {
        throw new PublishingError('CONFLICT', 'This payment intent is no longer pending.');
      }

      const verifiedAt = new Date().toISOString();
      intent.status = 'verified';
      intent.signature = input.signature;
      intent.payerAddress = input.payerAddress;
      intent.verifiedAt = verifiedAt;
      const payment: VerifiedPayment = {
        id: randomUUID(),
        intentId: intent.id,
        articleId: intent.articleId,
        creatorId: intent.creatorId,
        asset: intent.asset,
        amount: intent.amount,
        amountBaseUnits: intent.amountBaseUnits,
        cluster: intent.cluster,
        signature: input.signature,
        payerAddress: input.payerAddress,
        verifiedAt,
      };
      database.payments.push(payment);
      return { result: { intent, payment }, commit: true };
    });
  }

  const client = serviceClient();
  const { data: intentRow, error: intentError } = await client
    .from('publication_payment_intents')
    .select('*')
    .eq('id', input.intentId)
    .eq('creator_id', input.creatorId)
    .maybeSingle<IntentRow>();
  if (intentError) {
    console.error('Supabase intent read before settle failed', intentError.message);
    throw new PublishingError('UPSTREAM', 'Could not read the payment intent.');
  }
  if (!intentRow) throw new PublishingError('NOT_FOUND', 'That payment intent no longer exists.');

  const { data: existingRow } = await client
    .from('publication_payments')
    .select('*')
    .eq('intent_id', input.intentId)
    .maybeSingle<PaymentRow>();
  if (existingRow) {
    if (existingRow.signature !== input.signature) {
      throw new PublishingError(
        'CONFLICT',
        'This intent was already settled by a different transaction.',
      );
    }
    return { intent: intentFromRow(intentRow), payment: paymentFromRow(existingRow) };
  }
  if (intentRow.status !== 'pending') {
    throw new PublishingError('CONFLICT', 'This payment intent is no longer pending.');
  }
  if (await isSignatureUsed(input.signature)) {
    throw new PublishingError(
      'CONFLICT',
      'That transaction signature has already been used for another payment.',
    );
  }

  const verifiedAt = new Date().toISOString();
  const { data: updated, error: updateError } = await client
    .from('publication_payment_intents')
    .update({
      status: 'verified',
      signature: input.signature,
      payer_address: input.payerAddress,
      verified_at: verifiedAt,
    })
    .eq('id', input.intentId)
    .eq('creator_id', input.creatorId)
    .eq('status', 'pending')
    .select('*')
    .single<IntentRow>();
  if (updateError || !updated) {
    console.error('Supabase payment intent settle failed', updateError?.message);
    throw new PublishingError('CONFLICT', 'Could not settle the payment intent.');
  }

  const { data: paymentRow, error: paymentError } = await client
    .from('publication_payments')
    .insert({
      intent_id: input.intentId,
      publication_id: updated.publication_id,
      creator_id: input.creatorId,
      asset: updated.asset,
      amount: updated.amount,
      amount_base_units: updated.amount_base_units,
      cluster: updated.cluster,
      signature: input.signature,
      payer_address: input.payerAddress,
      verified_at: verifiedAt,
    })
    .select('*')
    .single<PaymentRow>();
  if (paymentError || !paymentRow) {
    console.error('Supabase verified payment insert failed', paymentError?.message);
    throw new PublishingError(
      paymentError?.code === '23505'
        ? 'CONFLICT'
        : 'UPSTREAM',
      'The intent was marked paid but the receipt could not be stored. Do not send another payment; contact the desk.',
    );
  }

  return { intent: intentFromRow(updated), payment: paymentFromRow(paymentRow) };
};
