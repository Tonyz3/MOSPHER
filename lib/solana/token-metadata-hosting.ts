import { randomUUID } from 'node:crypto';
import { PublishingError } from '@/lib/publishing/errors';
import { checkDbcMetadata } from '@/lib/solana/dbc-metadata';

export const TOKEN_METADATA_BUCKET = 'token-metadata';
export const TOKEN_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const TOKEN_DESCRIPTION_MAX_CHARS = 500;

export type TokenMetadataInput = {
  name: string;
  symbol: string;
  description: string;
  externalUrl: string;
  imageUrl: string;
  publication?: { title: string; url: string };
};

export type TokenMetadataDocument = {
  name: string;
  symbol: string;
  description: string;
  image: string;
  external_url: string;
  attributes?: Array<{ trait_type: string; value: string }>;
};

export const validateTokenMetadataInput = (input: TokenMetadataInput) => {
  const { name, symbol, description, externalUrl, imageUrl } = input;
  const blockers: string[] = [];
  const publication = input.publication;
  if (!description.trim()) blockers.push('Add a token description.');
  if (description.trim().length > TOKEN_DESCRIPTION_MAX_CHARS) {
    blockers.push(`Token descriptions can be at most ${TOKEN_DESCRIPTION_MAX_CHARS} characters.`);
  }
  for (const [label, value] of [['MOSPHER website URL', externalUrl], ['Token image URL', imageUrl]] as const) {
    try {
      if (new URL(value).protocol !== 'https:') blockers.push(`${label} must use HTTPS.`);
    } catch {
      blockers.push(`${label} must be a valid HTTPS URL.`);
    }
  }
  if (publication) {
    if (!publication.title.trim()) blockers.push('The linked publication needs a title.');
    try {
      if (new URL(publication.url).protocol !== 'https:') blockers.push('Publication URL must use HTTPS.');
    } catch {
      blockers.push('Publication URL must be a valid HTTPS URL.');
    }
  }
  const dbc = checkDbcMetadata({ name, symbol, uri: 'https://metadata.mospher.news/x.json' });
  blockers.push(...dbc.blockers.filter((message) => !message.includes('metadata URI')));
  return { ok: blockers.length === 0, blockers };
};

export const buildTokenMetadata = (input: TokenMetadataInput): TokenMetadataDocument => {
  const check = validateTokenMetadataInput(input);
  if (!check.ok) throw new PublishingError('VALIDATION', check.blockers.join(' '), 422);
  const publication = input.publication;
  return {
    name: input.name.trim(),
    symbol: input.symbol.trim().toUpperCase(),
    description: input.description.trim(),
    image: input.imageUrl,
    external_url: input.externalUrl,
    ...(publication
      ? { attributes: [{ trait_type: 'Publication', value: publication.title.trim() }, { trait_type: 'Publication URL', value: publication.url }] }
      : {}),
  };
};

export type StorageUploader = {
  upload(path: string, body: Blob | Uint8Array, options: { contentType: string; cacheControl: string; upsert: false }): Promise<{ error: { message: string } | null }>;
  getPublicUrl(path: string): { data: { publicUrl: string } };
};

export const imageExtension = (mime: string) => ({
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
} as Record<string, string>)[mime.toLowerCase()] ?? null;

const validImageBytes = async (file: Blob & { type: string }) => {
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const starts = (...values: number[]) => values.every((value, index) => bytes[index] === value);
  switch (file.type.toLowerCase()) {
    case 'image/png': return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case 'image/jpeg': return starts(0xff, 0xd8, 0xff);
    case 'image/gif': return starts(0x47, 0x49, 0x46, 0x38);
    case 'image/webp': return starts(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
    default: return false;
  }
};

export const hostTokenMetadata = async (
  input: Omit<TokenMetadataInput, 'imageUrl'> & { imageFile?: Blob & { type: string }; imageUrl?: string },
  storage: StorageUploader,
) => {
  let imageUrl = input.imageUrl?.trim() ?? '';
  if (input.imageFile) {
    const extension = imageExtension(input.imageFile.type);
    if (!extension) throw new PublishingError('VALIDATION', 'Upload a PNG, JPEG, WebP or GIF token image.', 422);
    if (input.imageFile.size === 0 || input.imageFile.size > TOKEN_IMAGE_MAX_BYTES) {
      throw new PublishingError('VALIDATION', 'Token images must be between 1 byte and 5 MB.', 422);
    }
    if (!(await validImageBytes(input.imageFile))) {
      throw new PublishingError('VALIDATION', 'The uploaded logo does not match its image type.', 422);
    }
    const imagePath = `${randomUUID()}/logo.${extension}`;
    const imageUpload = await storage.upload(imagePath, input.imageFile, {
      contentType: input.imageFile.type,
      cacheControl: '31536000',
      upsert: false,
    });
    if (imageUpload.error) throw new PublishingError('UPSTREAM', 'Could not upload the token logo. Please retry.');
    imageUrl = storage.getPublicUrl(imagePath).data.publicUrl;
  }
  const document = buildTokenMetadata({ ...input, imageUrl });
  const dbcCheck = checkDbcMetadata({ name: document.name, symbol: document.symbol, uri: 'https://metadata.mospher.news/x.json' });
  if (!dbcCheck.ok) throw new PublishingError('VALIDATION', dbcCheck.blockers.join(' '), 422);
  const path = `${randomUUID()}/metadata.json`;
  const uploaded = await storage.upload(path, new Blob([JSON.stringify(document)], { type: 'application/json' }), {
    contentType: 'application/json',
    cacheControl: '31536000',
    upsert: false,
  });
  if (uploaded.error) throw new PublishingError('UPSTREAM', 'Could not host token metadata. Please retry.');
  const metadataUri = storage.getPublicUrl(path).data.publicUrl;
  const finalCheck = checkDbcMetadata({ name: document.name, symbol: document.symbol, uri: metadataUri });
  if (!finalCheck.ok) throw new PublishingError('VALIDATION', finalCheck.blockers.join(' '), 422);
  return { metadataUri, imageUrl, document };
};
