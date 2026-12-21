'use client';

import { InfiniteScroll } from '@/components/ui';
import { fetchApi } from '@/lib/api-client';

interface InfiniteScrollWrapperProps {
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
    genre_ids?: number[];
  }>;
  genreId: number;
  mediaType: 'movie' | 'tv';
}

export function InfiniteScrollWrapper({
  initialItems,
  genreId,
  mediaType,
}: InfiniteScrollWrapperProps) {
  const fetchMore = async (page: number) => {
    return fetchApi<{ results: InfiniteScrollWrapperProps['initialItems']; total_pages: number }>(
      `/api/discover/${mediaType}?genre=${genreId}&page=${page}`,
    );
  };

  return (
    <InfiniteScroll
      initialItems={initialItems}
      fetchMore={fetchMore}
      mediaType={mediaType}
    />
  );
}
