import { EventEditor } from '@/components/studio/event-editor';
import { getPublishedStories } from '@/lib/publishing/public';
import { publishingBackend } from '@/lib/publishing/config';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'New event',
  path: '/studio/events/new',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

export default async function NewEventPage() {
  const stories = await getPublishedStories();

  return (
    <EventEditor
      backend={publishingBackend()}
      stories={stories.map((story) => ({
        slug: story.slug,
        title: story.title,
        category: story.category,
      }))}
    />
  );
}
