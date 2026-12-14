import { isSupabaseConfigured } from '@/lib/publishing/config';
import {
  localAppendAudit,
  localCreateCampaign,
  localCreateDispute,
  localEnsureServices,
  localGetCampaign,
  localGetCampaignForCreator,
  localGetDispute,
  localGetService,
  localListActiveCampaigns,
  localListAllCampaigns,
  localListAllDisputes,
  localListAudit,
  localListCampaignsByCreator,
  localListCampaignsByPublication,
  localListDisputesByCreator,
  localListServices,
  localSaveService,
  localUpdateCampaign,
  localUpdateDispute,
} from '@/lib/monetisation/local-store';
import {
  supabaseAppendAudit,
  supabaseCreateCampaign,
  supabaseCreateDispute,
  supabaseEnsureServices,
  supabaseGetCampaign,
  supabaseGetCampaignForCreator,
  supabaseGetDispute,
  supabaseGetService,
  supabaseListActiveCampaigns,
  supabaseListAllCampaigns,
  supabaseListAllDisputes,
  supabaseListAudit,
  supabaseListCampaignsByCreator,
  supabaseListCampaignsByPublication,
  supabaseListDisputesByCreator,
  supabaseListServices,
  supabaseSaveService,
  supabaseUpdateCampaign,
  supabaseUpdateDispute,
} from '@/lib/monetisation/supabase';
import type {
  MonetisationAuditEntry,
  MonetisationService,
  PaymentDispute,
  SponsorshipCampaign,
} from '@/lib/monetisation/types';

const backend = () => isSupabaseConfigured();

export const listServices = async () =>
  backend() ? supabaseListServices() : localListServices();

export const ensureServices = async () =>
  backend() ? supabaseEnsureServices() : localEnsureServices();

export const getService = async (key: string) =>
  backend() ? supabaseGetService(key) : localGetService(key);

export const saveService = async (service: MonetisationService) =>
  backend() ? supabaseSaveService(service) : localSaveService(service);

export const createCampaign = async (campaign: SponsorshipCampaign) =>
  backend() ? supabaseCreateCampaign(campaign) : localCreateCampaign(campaign);

export const getCampaign = async (id: string) =>
  backend() ? supabaseGetCampaign(id) : localGetCampaign(id);

export const getCampaignForCreator = async (id: string, creatorId: string) =>
  backend() ? supabaseGetCampaignForCreator(id, creatorId) : localGetCampaignForCreator(id, creatorId);

export const listCampaignsByCreator = async (creatorId: string) =>
  backend() ? supabaseListCampaignsByCreator(creatorId) : localListCampaignsByCreator(creatorId);

export const listCampaignsByPublication = async (publicationId: string) =>
  backend()
    ? supabaseListCampaignsByPublication(publicationId)
    : localListCampaignsByPublication(publicationId);

export const listAllCampaigns = async () =>
  backend() ? supabaseListAllCampaigns() : localListAllCampaigns();

export const listActiveCampaigns = async () =>
  backend() ? supabaseListActiveCampaigns() : localListActiveCampaigns();

export const updateCampaign = async (id: string, patch: Partial<SponsorshipCampaign>) =>
  backend() ? supabaseUpdateCampaign(id, patch) : localUpdateCampaign(id, patch);

export const createDispute = async (dispute: PaymentDispute) =>
  backend() ? supabaseCreateDispute(dispute) : localCreateDispute(dispute);

export const getDispute = async (id: string) =>
  backend() ? supabaseGetDispute(id) : localGetDispute(id);

export const listDisputesByCreator = async (creatorId: string) =>
  backend() ? supabaseListDisputesByCreator(creatorId) : localListDisputesByCreator(creatorId);

export const listAllDisputes = async () =>
  backend() ? supabaseListAllDisputes() : localListAllDisputes();

export const updateDispute = async (id: string, patch: Partial<PaymentDispute>) =>
  backend() ? supabaseUpdateDispute(id, patch) : localUpdateDispute(id, patch);

export const appendAudit = async (
  entry: Omit<MonetisationAuditEntry, 'id' | 'createdAt'>,
) => (backend() ? supabaseAppendAudit(entry) : localAppendAudit(entry));

export const listAudit = async (limit = 100) =>
  backend() ? supabaseListAudit(limit) : localListAudit(limit);
