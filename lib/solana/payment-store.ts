import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { writeLocalJson } from '@/lib/local-store-write';
import { createClient } from '@supabase/supabase-js';
import { PublishingError } from '@/lib/publishing/errors';
import { isSupabaseConfigured } from '@/lib/publishing/config';
import { supabaseServiceKey, supabaseUrl } from '@/lib/supabase/env';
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
    intents: Array.isArray(candidate.intents)
      ? candidate.intents.map((intent) => ({
          ...intent,
          purpose: intent.purpose ?? 'publication_fee',
          serviceKey: intent.serviceKey ?? 'publication_fee',
        }))
      : [],
    payments: Array.isArray(candidate.payments)
      ? candidate.payments.map((payment) => ({
          ...payment,
          purpose: payment.purpose ?? 'publication_fee',
          serviceKey: payment.serviceKey ?? 'publication_fee',
        }))
      : [],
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
        'The preview payment data could not be read. Reset the preview data or contact support.',
      );
    }
    throw error;
  }
};

const writeDatabase = async (database: LocalDatabase) => {
  await writeLocalJson(dataDirectory(), dataFile(), database);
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

const serviceKey = () => supabaseServiceKey();

const serviceClient = () => {
  const url = supabaseUrl();
  const key = serviceKey();
  if (!url || !key) {
    throw new PublishingError(
      'CONFIGURATION',
      'Payments are verified on the server, but verification is not available right now. Please try again later.',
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
  purpose: PaymentIntent['purpose'];
  campaign_id: string | null;
  service_key: string;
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
  purpose: VerifiedPayment['purpose'];
  campaign_id: string | null;
  service_key: string;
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
  purpose: row.purpose ?? 'publication_fee',
  ...(row.campaign_id ? { campaignId: row.campaign_id } : {}),
  serviceKey: row.service_key ?? 'publication_fee',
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
  purpose: row.purpose ?? 'publication_fee',
  ...(row.campaign_id ? { campaignId: row.campaign_id } : {}),
  serviceKey: row.service_key ?? 'publication_fee',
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
      purpose: intent.purpose,
      campaign_id: intent.campaignId ?? null,
      service_key: intent.serviceKey,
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
  purpose: VerifiedPayment['purpose'] = 'publication_fee',
): Promise<VerifiedPayment | null> => {
  if (!isSupabaseConfigured()) {
    return transact(async (database) => ({
      result:
        [...database.payments]
          .filter(
            (payment) =>
              payment.articleId === articleId &&
              payment.creatorId === creatorId &&
              (payment.purpose ?? 'publication_fee') === purpose,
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
    .eq('purpose', purpose)
    .order('verified_at', { ascending: false })
    .limit(1)
    .maybeSingle<PaymentRow>();
  if (error) {
    console.error('Supabase verified payment read failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not read the verified payment record.');
  }
  return data ? paymentFromRow(data) : null;
};

export const getVerifiedPaymentForCampaign = async (
  campaignId: string,
): Promise<VerifiedPayment | null> => {
  if (!isSupabaseConfigured()) {
    return transact(async (database) => ({
      result:
        [...database.payments]
          .filter((payment) => payment.campaignId === campaignId)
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
    .eq('campaign_id', campaignId)
    .order('verified_at', { ascending: false })
    .limit(1)
    .maybeSingle<PaymentRow>();
  if (error) {
    throw new PublishingError('UPSTREAM', 'Could not read the campaign payment record.');
  }
  return data ? paymentFromRow(data) : null;
};

export const getPaymentIntentById = async (intentId: string): Promise<PaymentIntent | null> => {
  if (!isSupabaseConfigured()) {
    return transact(async (database) => ({
      result: database.intents.find((intent) => intent.id === intentId) ?? null,
    }));
  }
  const client = serviceClient();
  const { data, error } = await client
    .from('publication_payment_intents')
    .select('*')
    .eq('id', intentId)
    .maybeSingle<IntentRow>();
  if (error) throw new PublishingError('UPSTREAM', 'Could not read the payment intent.');
  return data ? intentFromRow(data) : null;
};

export const listPaymentIntentsByCreator = async (
  creatorId: string,
): Promise<PaymentIntent[]> => {
  if (!isSupabaseConfigured()) {
    return transact(async (database) => ({
      result: [...database.intents]
        .filter((intent) => intent.creatorId === creatorId)
        .sort(
          (left, right) =>
            new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
        ),
    }));
  }
  const client = serviceClient();
  const { data, error } = await client
    .from('publication_payment_intents')
    .select('*')
    .eq('creator_id', creatorId)
    .order('created_at', { ascending: false });
  if (error) throw new PublishingError('UPSTREAM', 'Could not read your payment records.');
  return (data ?? []).map((row) => intentFromRow(row as IntentRow));
};

export const listAllPaymentIntents = async (): Promise<PaymentIntent[]> => {
  if (!isSupabaseConfigured()) {
    return transact(async (database) => ({
      result: [...database.intents].sort(
        (left, right) =>
          new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
      ),
    }));
  }
  const client = serviceClient();
  const { data, error } = await client
    .from('publication_payment_intents')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new PublishingError('UPSTREAM', 'Could not read payment records.');
  return (data ?? []).map((row) => intentFromRow(row as IntentRow));
};

export const getVerifiedPaymentByIntent = async (
  intentId: string,
): Promise<VerifiedPayment | null> => {
  if (!isSupabaseConfigured()) {
    return transact(async (database) => ({
      result: database.payments.find((payment) => payment.intentId === intentId) ?? null,
    }));
  }
  const client = serviceClient();
  const { data, error } = await client
    .from('publication_payments')
    .select('*')
    .eq('intent_id', intentId)
    .maybeSingle<PaymentRow>();
  if (error) throw new PublishingError('UPSTREAM', 'Could not read the payment receipt.');
  return data ? paymentFromRow(data) : null;
};

export const markIntentStatus = async (
  intentId: string,
  status: PaymentIntentStatus,
  input: { signature?: string; failureReason?: string } = {},
): Promise<PaymentIntent> => {
  if (!isSupabaseConfigured()) {
    return transact(async (database) => {
      const intent = database.intents.find((entry) => entry.id === intentId);
      if (!intent) throw new PublishingError('NOT_FOUND', 'That payment intent no longer exists.');
      intent.status = status;
      if (input.signature) intent.signature = input.signature;
      if (input.failureReason) intent.failureReason = input.failureReason;
      return { result: intent, commit: true };
    });
  }
  const client = serviceClient();
  const row: Record<string, unknown> = { status };
  if (input.signature) row.signature = input.signature;
  if (input.failureReason) row.failure_reason = input.failureReason;
  const { data, error } = await client
    .from('publication_payment_intents')
    .update(row)
    .eq('id', intentId)
    .select('*')
    .single<IntentRow>();
  if (error || !data) {
    throw new PublishingError('UPSTREAM', 'Could not update the payment intent status.');
  }
  return intentFromRow(data);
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
      if (intent.status === 'verified') {
        if (intent.signature !== input.signature) {
          throw new PublishingError(
            'CONFLICT',
            'This intent was already settled by a different transaction.',
          );
        }
      } else if (!['pending', 'submitted', 'confirming'].includes(intent.status)) {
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
        purpose: intent.purpose,
        ...(intent.campaignId ? { campaignId: intent.campaignId } : {}),
        serviceKey: intent.serviceKey,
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
  const storeReceipt = async (intent: IntentRow, verifiedAt: string): Promise<PaymentRow> => {
    const { data, error } = await client
      .from('publication_payments')
      .insert({
        intent_id: input.intentId,
        publication_id: intent.publication_id,
        creator_id: input.creatorId,
        purpose: intent.purpose,
        campaign_id: intent.campaign_id,
        service_key: intent.service_key,
        asset: intent.asset,
        amount: intent.amount,
        amount_base_units: intent.amount_base_units,
        cluster: intent.cluster,
        signature: input.signature,
        payer_address: input.payerAddress,
        verified_at: verifiedAt,
      })
      .select('*')
      .single<PaymentRow>();
    if (!error && data) return data;

    if (error?.code === '23505') {
      const { data: raced } = await client
        .from('publication_payments')
        .select('*')
        .eq('intent_id', input.intentId)
        .maybeSingle<PaymentRow>();
      if (raced && raced.signature === input.signature) return raced;
    }

    console.error('Supabase verified payment insert failed', error?.message);
    throw new PublishingError(
      error?.code === '23505' ? 'CONFLICT' : 'UPSTREAM',
      'The intent was marked paid but the receipt could not be stored. Do not send another payment; contact the desk.',
    );
  };

  if (intentRow.status === 'verified') {
    if (intentRow.signature !== input.signature) {
      throw new PublishingError(
        'CONFLICT',
        'This intent was already settled by a different transaction.',
      );
    }
    // Recover a receipt when the intent was marked paid but the insert failed.
    const payment = await storeReceipt(
      intentRow,
      intentRow.verified_at ?? new Date().toISOString(),
    );
    return { intent: intentFromRow(intentRow), payment: paymentFromRow(payment) };
  }
  if (intentRow.status !== 'pending' && !['submitted', 'confirming'].includes(intentRow.status)) {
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
    .in('status', ['pending', 'submitted', 'confirming'])
    .select('*')
    .single<IntentRow>();
  if (updateError || !updated) {
    console.error('Supabase payment intent settle failed', updateError?.message);
    throw new PublishingError('CONFLICT', 'Could not settle the payment intent.');
  }

  const paymentRow = await storeReceipt(updated, verifiedAt);
  return { intent: intentFromRow(updated), payment: paymentFromRow(paymentRow) };
};
