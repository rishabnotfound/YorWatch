'use client';

import { InfiniteScroll } from '@/components/ui';
import { fetchApi } from '@/lib/api-client';

interface SearchResultsWrapperProps {
  query: string;
  initialItems: Array<{
    id: number;
    title?: string;
    name?: string;
    overview?: string;
    poster_path: string | null;
    backdrop_path?: string | null;
    vote_average: number;
    release_date?: string;
    first_air_date?: string;
    media_type?: 'movie' | 'tv';
  }>;
  totalPages: number;
}

export function SearchResultsWrapper({
  query,
  initialItems,
}: SearchResultsWrapperProps) {
  const fetchMore = async (page: number) => {
    return fetchApi<{ results: SearchResultsWrapperProps['initialItems']; total_pages: number }>(
      `/api/search/multi?q=${encodeURIComponent(query)}&page=${page}`,
    );
  };

  return (
    <InfiniteScroll
      initialItems={initialItems}
      fetchMore={fetchMore}
    />
  );
}
