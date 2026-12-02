import { NextResponse } from 'next/server';
import { signOut } from '@/lib/publishing/auth';
import { errorResponse, noStore } from '@/lib/publishing/http';

export const runtime = 'nodejs';

export async function POST() {
  try {
    await signOut();
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
