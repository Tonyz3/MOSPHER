import { NextResponse } from 'next/server';
import { requireEditor } from '@/lib/publishing/auth';
import { errorResponse, readJson } from '@/lib/publishing/http';
import {
  listEditorialPicks,
  removeEditorialPick,
  saveEditorialPick,
} from '@/lib/discovery/editorial';

export const runtime = 'nodejs';

/**
 * Editorial curation API.
 *
 * Every method re-checks the editor role on the server. The client never sends
 * a creator id or a publication id that is trusted blindly; the repository
 * resolves the slug against currently published stories and rejects sponsored
 * or unpublished records.
 */

export async function GET() {
  try {
    await requireEditor();
    const result = await listEditorialPicks();
    return NextResponse.json(
      { picks: result.picks, available: result.available },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const profile = await requireEditor();
    const payload = await readJson(request);
    const input = (payload ?? {}) as Record<string, unknown>;
    const pick = await saveEditorialPick({
      slug: typeof input.slug === 'string' ? input.slug : '',
      note: typeof input.note === 'string' ? input.note : '',
      position: typeof input.position === 'number' ? input.position : 0,
      createdBy: profile.id,
    });
    return NextResponse.json(
      { pick },
      { status: 201, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await requireEditor();
    const payload = await readJson(request);
    const input = (payload ?? {}) as Record<string, unknown>;
    const removed = await removeEditorialPick(
      typeof input.id === 'string' ? input.id : '',
    );
    return NextResponse.json(
      { removed },
      { status: removed ? 200 : 404, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
