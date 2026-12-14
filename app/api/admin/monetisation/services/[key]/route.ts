import { NextResponse } from 'next/server';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { updateServiceConfig } from '@/lib/monetisation/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  try {
    const { key } = await params;
    const service = await updateServiceConfig(key, await readJson(request));
    return NextResponse.json({ service }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
