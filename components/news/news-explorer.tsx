'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { StoryRow } from '@/components/site/story-card';
import { storyCategories } from '@/lib/content/stories';
import type { Story, StoryCategory } from '@/lib/types';

type Filter = (typeof storyCategories)[number];

export function NewsExplorer({ stories }: { stories: Story[] }) {
  const [category, setCategory] = useState<Filter>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return stories.filter((story) => {
      const matchesCategory = category === 'All' || story.category === (category as StoryCategory);
      const matchesQuery =
        !term ||
        `${story.title} ${story.dek} ${story.assets.join(' ')} ${story.author.name}`
          .toLowerCase()
          .includes(term);
      return matchesCategory && matchesQuery;
    });
  }, [category, query, stories]);

  return (
    <div>
      <div className="flex flex-col gap-4 border-y border-line py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 scroll-fade-r" role="group" aria-label="Filter by category">
          {storyCategories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              aria-pressed={category === item}
              className="chip shrink-0"
              data-active={category === item}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-64">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <label htmlFor="wire-search" className="sr-only">
            Search the wire
          </label>
          <input
            id="wire-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter stories…"
            className="h-9 w-full rounded-xs border border-line bg-transparent pl-8 pr-3 text-[12px] text-paper outline-none transition-colors placeholder:text-faint hover:border-line-strong focus:border-paper"
          />
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
        <span>
          {filtered.length} {filtered.length === 1 ? 'story' : 'stories'}
          {category !== 'All' ? ` · ${category}` : ''}
        </span>
        <span>Newest first</span>
      </div>

      {filtered.length === 0 ? (
        <div className="border-b border-line py-16 text-center">
          <p className="font-display text-2xl text-paper">Nothing on that frequency.</p>
          <p className="mt-2 text-[12px] text-muted">Try a different category or clear the filter.</p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setQuery('');
            }}
            className="mt-5 font-mono text-[10px] uppercase tracking-[0.14em] text-signal hover:text-paper"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div>
          {filtered.map((story, index) => (
            <StoryRow key={story.slug} story={story} index={index} />
          ))}
        </div>
      )}
    </div>
  );
}
