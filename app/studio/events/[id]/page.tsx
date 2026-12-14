import { notFound } from 'next/navigation';
import { EventEditor } from '@/components/studio/event-editor';
import { getMyEvent } from '@/lib/events/repository';
import { PublishingError } from '@/lib/publishing/errors';
import { getPublishedStories } from '@/lib/publishing/public';
import { publishingBackend } from '@/lib/publishing/config';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Edit event',
  path: '/studio/events',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

export default async function EditEventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let event;
  try {
    event = await getMyEvent(id);
  } catch (error) {
    if (error instanceof PublishingError && error.code === 'NOT_FOUND') notFound();
    throw error;
  }

  const stories = await getPublishedStories();

  return (
    <EventEditor
      event={event}
      backend={publishingBackend()}
      stories={stories.map((story) => ({
        slug: story.slug,
        title: story.title,
        category: story.category,
      }))}
    />
  );
}
