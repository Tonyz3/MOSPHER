import { StoryEditor } from '@/components/studio/story-editor';
import { storyBySlug } from '@/lib/content/stories';
import { buildMetadata } from '@/lib/seo';
import type { StoryBlock, Verification } from '@/lib/types';

export const metadata = buildMetadata({
  title: 'New story',
  path: '/studio/new',
  noIndex: true,
});

const blocksToText = (blocks: StoryBlock[]) =>
  blocks
    .map((block) => {
      if (block.type === 'h2') return `## ${block.text}`;
      if (block.type === 'p') return block.text;
      if (block.type === 'quote') return `“${block.text}”${block.attribution ? ` — ${block.attribution}` : ''}`;
      if (block.type === 'list') return block.items.map((item) => `- ${item}`).join('\n');
      return `${block.title}: ${block.text}`;
    })
    .join('\n\n');

export default async function NewStoryPage({
  searchParams,
}: {
  searchParams: Promise<{ draft?: string }>;
}) {
  const { draft } = await searchParams;
  const story = draft ? storyBySlug(draft) : undefined;

  const seed = story
    ? {
        title: story.title,
        dek: story.dek,
        category: story.category,
        verification: story.verification as Verification,
        body: blocksToText(story.blocks),
        sources: story.sources.map((source) => `${source.publisher} — ${source.title}`),
        assets: story.assets,
      }
    : undefined;

  return <StoryEditor seed={seed} draftSlug={draft} />;
}
