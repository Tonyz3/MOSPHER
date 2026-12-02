import { NextResponse } from 'next/server';
import { requireProfile } from '@/lib/publishing/auth';
import { updateProfile } from '@/lib/publishing/auth';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { validateProfileInput } from '@/lib/publishing/validation';

export const runtime = 'nodejs';

export async function PATCH(request: Request) {
  try {
    const profile = await requireProfile();
    const input = validateProfileInput(await readJson(request));
    const updated = await updateProfile(profile.id, input);
    return NextResponse.json({ profile: updated }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
