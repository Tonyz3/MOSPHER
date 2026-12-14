import { mkdir, rename, writeFile } from 'node:fs/promises';
import { PublishingError } from '@/lib/publishing/errors';

/**
 * The local JSON stores are a development fallback, never production storage.
 * Serverless hosts such as Vercel expose a read-only filesystem at runtime, so a
 * write fails with EROFS/EACCES instead of a useful message. Translate those
 * codes into a configuration error the UI can explain, while leaving genuine
 * disk failures (full disk, corrupt path) visible to the server log.
 */
const READ_ONLY_CODES = new Set(['EROFS', 'EACCES', 'EPERM', 'ENOTDIR']);

export const writeLocalJson = async (
  directory: string,
  file: string,
  value: unknown,
): Promise<void> => {
  try {
    await mkdir(directory, { recursive: true });
    const temporary = `${file}.${process.pid}.tmp`;
    await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
    await rename(temporary, file);
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code && READ_ONLY_CODES.has(code)) {
      throw new PublishingError(
        'CONFIGURATION',
        'This workspace cannot save changes right now. Please try again later or contact support.',
      );
    }
    throw error;
  }
};
