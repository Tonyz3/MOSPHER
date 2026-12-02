import { NextResponse } from 'next/server';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { publishingBackend } from '@/lib/publishing/config';
import { errorResponse, noStore } from '@/lib/publishing/http';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const profile = await getCurrentProfile();
    return NextResponse.json(
      { profile, backend: publishingBackend() },
      { headers: noStore },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
