import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  MAX_QUERY_LENGTH,
  searchQueryIsValid,
} from '@/lib/discovery/search';
import type { SearchKind, SearchKindFilter, SearchRequest, SearchSort } from '@/lib/discovery/types';

const kinds: SearchKind[] = ['story', 'event', 'asset', 'creator', 'topic', 'page'];

export const sanitiseQuery = (value: string) =>
  value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const parseKind = (value: string | null): SearchKindFilter => {
  if (!value) return 'all';
  const candidate = value.trim().toLowerCase();
  return kinds.includes(candidate as SearchKind) ? (candidate as SearchKind) : 'all';
};

const parseSort = (value: string | null): SearchSort =>
  value?.trim().toLowerCase() === 'newest' ? 'newest' : 'relevance';

const parseInteger = (value: string | null, fallback: number, min: number, max: number) => {
  const parsed = Number.parseInt(value ?? '', 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

export type ParsedSearchRequest = {
  request: SearchRequest;
  error: string | null;
};

/**
 * Build the request and shareable locations for a results-page interaction.
 *
 * A progressive "load more" must request the next page (otherwise it appends a
 * duplicate of page 1) while keeping the shareable URL on page 1, so opening the
 * link shows the first page rather than only the appended tail.
 */
export const buildSearchLocations = (input: {
  query: string;
  kind: SearchKindFilter;
  sort: SearchSort;
  topic: string;
  page: number;
  append: boolean;
}) => {
  const params = new URLSearchParams();
  const query = input.query.trim();
  if (query) params.set('q', query);
  if (input.kind !== 'all') params.set('type', input.kind);
  if (input.sort !== 'relevance') params.set('sort', input.sort);
  if (input.topic) params.set('topic', input.topic);
  if (input.page > 1) params.set('page', String(input.page));

  const shareableParams = new URLSearchParams(params);
  if (input.append) shareableParams.delete('page');

  return {
    request: `/api/search${params.toString() ? `?${params.toString()}` : ''}`,
    shareable: `/search${
      shareableParams.toString() ? `?${shareableParams.toString()}` : ''
    }`,
  };
};

/** One parser shared by the API route and the server-rendered results page. */
export const parseSearchRequest = (params: URLSearchParams): ParsedSearchRequest => {
  const query = sanitiseQuery(params.get('q') ?? '');
  if (!searchQueryIsValid(query)) {
    return {
      request: { query: query.slice(0, MAX_QUERY_LENGTH) },
      error: `Keep the search under ${MAX_QUERY_LENGTH} characters.`,
    };
  }

  const topicParam = sanitiseQuery(params.get('topic') ?? '').toLowerCase();
  return {
    request: {
      query,
      kind: parseKind(params.get('type')),
      sort: parseSort(params.get('sort')),
      topic: /^[a-z0-9-]{1,48}$/.test(topicParam) ? topicParam : null,
      page: parseInteger(params.get('page'), 1, 1, 500),
      pageSize: parseInteger(params.get('limit'), DEFAULT_PAGE_SIZE, 1, MAX_PAGE_SIZE),
    },
    error: null,
  };
};
