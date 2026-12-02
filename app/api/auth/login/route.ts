import { NextResponse } from 'next/server';
import { signIn } from '@/lib/publishing/auth';
import { publishingBackend } from '@/lib/publishing/config';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const body = (await readJson(request)) as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const result = await signIn(email, password);
    return NextResponse.json(
      { ...result, backend: publishingBackend() },
      { headers: noStore },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
