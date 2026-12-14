import { createClient } from '@supabase/supabase-js';
import { PublishingError } from '@/lib/publishing/errors';
import { supabaseServiceKey, supabaseUrl } from '@/lib/supabase/env';
import type { EditorialPick } from '@/lib/discovery/types';

/**
 * Supabase adapter for editorial picks.
 *
 * Picks are curation metadata, not publication state. Every write goes through
 * the service role on the server and the API layer additionally requires an
 * editor profile, so a browser session can never label its own story as an
 * editorial pick. There are deliberately no browser policies on the table.
 */

type PickRow = {
  id: string;
  publication_id: string | null;
  slug: string;
  note: string | null;
  position: number;
  active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
};

const serviceKey = () => supabaseServiceKey();

const serviceClient = () => {
  const url = supabaseUrl();
  const key = serviceKey();
  if (!url || !key) {
    throw new PublishingError(
      'CONFIGURATION',
      'Editorial curation is not available right now. Please try again later.',
    );
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
};

const missingTable = (error: { code?: string } | null) =>
  error?.code === '42P01' || error?.code === '42703' || error?.code === 'PGRST200';

export const supabaseEditorialPicksAvailable = () =>
  Boolean(supabaseUrl() && serviceKey());

const fromRow = (row: PickRow): EditorialPick => ({
  id: row.id,
  ...(row.publication_id ? { publicationId: row.publication_id } : {}),
  slug: row.slug,
  note: row.note ?? '',
  position: row.position,
  active: row.active,
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const supabaseListEditorialPicks = async (): Promise<EditorialPick[] | null> => {
  const client = serviceClient();
  const { data, error } = await client
    .from('editorial_picks')
    .select('*')
    .order('position', { ascending: true })
    .order('updated_at', { ascending: false })
    .returns<PickRow[]>();
  if (error) {
    if (!missingTable(error)) {
      console.error('Supabase editorial pick read failed', error.message);
    }
    return null;
  }
  return (data ?? []).map(fromRow);
};

export const supabaseUpsertEditorialPick = async (
  pick: EditorialPick,
): Promise<EditorialPick> => {
  const client = serviceClient();
  const now = new Date().toISOString();
  const { data, error } = await client
    .from('editorial_picks')
    .upsert(
      {
        ...(pick.publicationId ? { publication_id: pick.publicationId } : {}),
        slug: pick.slug,
        note: pick.note,
        position: pick.position,
        active: true,
        created_by: pick.createdBy,
        updated_at: now,
      },
      { onConflict: 'slug' },
    )
    .select('*')
    .single<PickRow>();
  if (error || !data) {
    throw new PublishingError(
      'UPSTREAM',
      error?.message ?? 'The editorial pick could not be saved.',
    );
  }
  return fromRow(data);
};

export const supabaseRemoveEditorialPick = async (id: string): Promise<boolean> => {
  const client = serviceClient();
  const { error, count } = await client
    .from('editorial_picks')
    .delete({ count: 'exact' })
    .eq('id', id);
  if (error) {
    throw new PublishingError('UPSTREAM', error.message);
  }
  return (count ?? 0) > 0;
};
