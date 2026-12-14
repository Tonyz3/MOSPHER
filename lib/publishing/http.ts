import { NextResponse } from 'next/server';
import { PublishingError } from '@/lib/publishing/errors';

export {
  assertTrustedMutation,
  MAX_JSON_BYTES,
  readJson,
} from '@/lib/publishing/request-guard';

export const errorResponse = (error: unknown) => {
  if (error instanceof PublishingError) {
    return NextResponse.json(
      { error: error.message, code: error.code, fields: error.fields },
      { status: error.status, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  console.error('Unhandled publishing error', error);
  return NextResponse.json(
    { error: 'Unexpected server error. Nothing was written.', code: 'UPSTREAM' },
    { status: 500, headers: { 'Cache-Control': 'no-store' } },
  );
};

export const noStore = { 'Cache-Control': 'no-store' } as const;
