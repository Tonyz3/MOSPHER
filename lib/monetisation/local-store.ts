import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { writeLocalJson } from '@/lib/local-store-write';
import { PublishingError } from '@/lib/publishing/errors';
import { campaignIsActive, defaultServices, effectiveCampaignStatus } from '@/lib/monetisation/config';
import type {
  MonetisationAuditEntry,
  MonetisationService,
  PaymentDispute,
  SponsorshipCampaign,
} from '@/lib/monetisation/types';

/**
 * Local monetisation store.
 *
 * Payments live in `solana-payments.json`; this file holds the catalogue,
 * campaigns, disputes and audit entries. It is a single-process development
 * fallback and is only used when Supabase is not configured.
 */

type LocalDatabase = {
  version: 1;
  services: MonetisationService[];
  campaigns: SponsorshipCampaign[];
  disputes: PaymentDispute[];
  audit: MonetisationAuditEntry[];
};

const emptyDatabase = (): LocalDatabase => ({
  version: 1,
  services: [],
  campaigns: [],
  disputes: [],
  audit: [],
});

const dataDirectory = () =>
  process.env.MOSPHER_DATA_DIR
    ? path.resolve(process.env.MOSPHER_DATA_DIR)
    : path.join(process.cwd(), '.data');

const dataFile = () => path.join(dataDirectory(), 'monetisation.json');

let queue: Promise<unknown> = Promise.resolve();

const normalise = (value: unknown): LocalDatabase => {
  if (!value || typeof value !== 'object') return emptyDatabase();
  const candidate = value as Partial<LocalDatabase>;
  return {
    version: 1,
    services: Array.isArray(candidate.services) ? candidate.services : [],
    campaigns: Array.isArray(candidate.campaigns) ? candidate.campaigns : [],
    disputes: Array.isArray(candidate.disputes) ? candidate.disputes : [],
    audit: Array.isArray(candidate.audit) ? candidate.audit : [],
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
        'The preview monetisation data could not be read. Reset the preview data or contact support.',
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

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export const localEnsureServices = async (): Promise<MonetisationService[]> =>
  transact(async (database) => {
    if (database.services.length === 0) {
      database.services = defaultServices();
      return { result: clone(database.services), commit: true };
    }
    let changed = false;
    for (const seed of defaultServices()) {
      if (!database.services.some((service) => service.key === seed.key)) {
        database.services.push(seed);
        changed = true;
      }
    }
    return { result: clone(database.services), commit: changed };
  });

export const localListServices = async (): Promise<MonetisationService[]> =>
  clone(await localEnsureServices());

export const localGetService = async (key: string): Promise<MonetisationService | null> => {
  const services = await localEnsureServices();
  return services.find((service) => service.key === key) ?? null;
};

export const localSaveService = async (
  service: MonetisationService,
): Promise<MonetisationService> =>
  transact(async (database) => {
    if (database.services.length === 0) database.services = defaultServices();
    const index = database.services.findIndex((entry) => entry.key === service.key);
    if (index >= 0) database.services[index] = service;
    else database.services.push(service);
    return { result: clone(service), commit: true };
  });

export const localCreateCampaign = async (
  campaign: SponsorshipCampaign,
): Promise<SponsorshipCampaign> =>
  transact(async (database) => {
    database.campaigns.push(campaign);
    return { result: clone(campaign), commit: true };
  });

export const localGetCampaign = async (id: string): Promise<SponsorshipCampaign | null> =>
  transact(async (database) => ({
    result: clone(database.campaigns.find((campaign) => campaign.id === id) ?? null),
  }));

export const localGetCampaignForCreator = async (
  id: string,
  creatorId: string,
): Promise<SponsorshipCampaign | null> =>
  transact(async (database) => ({
    result: clone(
      database.campaigns.find(
        (campaign) => campaign.id === id && campaign.creatorId === creatorId,
      ) ?? null,
    ),
  }));

export const localListCampaignsByCreator = async (
  creatorId: string,
): Promise<SponsorshipCampaign[]> =>
  transact(async (database) => ({
    result: clone(
      database.campaigns
        .filter((campaign) => campaign.creatorId === creatorId)
        .sort(
          (left, right) =>
            new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
        ),
    ),
  }));

export const localListCampaignsByPublication = async (
  publicationId: string,
): Promise<SponsorshipCampaign[]> =>
  transact(async (database) => ({
    result: clone(
      database.campaigns.filter((campaign) => campaign.publicationId === publicationId),
    ),
  }));

export const localListAllCampaigns = async (): Promise<SponsorshipCampaign[]> =>
  transact(async (database) => ({
    result: clone(
      [...database.campaigns].sort(
        (left, right) =>
          new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
      ),
    ),
  }));

export const localListActiveCampaigns = async (): Promise<SponsorshipCampaign[]> =>
  transact(async (database) => ({
    result: clone(database.campaigns.filter((campaign) => campaignIsActive(campaign))),
  }));

export const localUpdateCampaign = async (
  id: string,
  patch: Partial<SponsorshipCampaign>,
): Promise<SponsorshipCampaign> =>
  transact(async (database) => {
    const campaign = database.campaigns.find((entry) => entry.id === id);
    if (!campaign) throw new PublishingError('NOT_FOUND', 'That campaign no longer exists.');
    Object.assign(campaign, patch, {
      status: effectiveCampaignStatus({ ...campaign, ...patch }),
      updatedAt: new Date().toISOString(),
    });
    return { result: clone(campaign), commit: true };
  });

export const localCreateDispute = async (dispute: PaymentDispute): Promise<PaymentDispute> =>
  transact(async (database) => {
    database.disputes.push(dispute);
    return { result: clone(dispute), commit: true };
  });

export const localGetDispute = async (id: string): Promise<PaymentDispute | null> =>
  transact(async (database) => ({
    result: clone(database.disputes.find((dispute) => dispute.id === id) ?? null),
  }));

export const localListDisputesByCreator = async (creatorId: string): Promise<PaymentDispute[]> =>
  transact(async (database) => ({
    result: clone(
      database.disputes
        .filter((dispute) => dispute.creatorId === creatorId)
        .sort(
          (left, right) =>
            new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
        ),
    ),
  }));

export const localListAllDisputes = async (): Promise<PaymentDispute[]> =>
  transact(async (database) => ({
    result: clone(
      [...database.disputes].sort(
        (left, right) =>
          new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
      ),
    ),
  }));

export const localUpdateDispute = async (
  id: string,
  patch: Partial<PaymentDispute>,
): Promise<PaymentDispute> =>
  transact(async (database) => {
    const dispute = database.disputes.find((entry) => entry.id === id);
    if (!dispute) throw new PublishingError('NOT_FOUND', 'That dispute no longer exists.');
    Object.assign(dispute, patch, { updatedAt: new Date().toISOString() });
    return { result: clone(dispute), commit: true };
  });

export const localAppendAudit = async (
  entry: Omit<MonetisationAuditEntry, 'id' | 'createdAt'>,
): Promise<MonetisationAuditEntry> =>
  transact(async (database) => {
    const record: MonetisationAuditEntry = {
      ...entry,
      id: randomUUID(),
      createdAt: new Date().toISOString(),
    };
    database.audit.push(record);
    return { result: clone(record), commit: true };
  });

export const localListAudit = async (limit = 100): Promise<MonetisationAuditEntry[]> =>
  transact(async (database) => ({
    result: clone(
      [...database.audit]
        .sort(
          (left, right) =>
            new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
        )
        .slice(0, limit),
    ),
  }));
