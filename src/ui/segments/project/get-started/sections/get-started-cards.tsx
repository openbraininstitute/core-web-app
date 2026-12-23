'use client';

import { useQuery } from '@tanstack/react-query';

import { getClient } from '@/services/sanity/client';
import {
  ProjectHomeGetStartedQuery,
  type TProjectHomeData,
} from '@/ui/segments/project/get-started/query';
import { keyBuilder as keyBuilderExternal } from '@/ui/use-query-keys/third-parties';

import { AiAssistantsBlock } from './ai-assistants-block';
import { GetStartedCard } from './get-started-card';
import { GetStartedCardsSkeleton } from './get-started-skeletons';

export function GetStartedCards() {
  const client = getClient();

  const { data, isLoading } = useQuery({
    queryKey: keyBuilderExternal.projectHomeGetStarted(),
    queryFn: () =>
      client.fetch<TProjectHomeData>(ProjectHomeGetStartedQuery, {}, { next: { revalidate: 0 } }),
    staleTime: 0,
  });

  const cards = data?.getStarted ?? [];

  return (
    <div className="flex flex-col gap-4">
      {isLoading && <GetStartedCardsSkeleton />}
      {cards.length > 0 && (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => (
            <GetStartedCard key={card._key} card={card} />
          ))}
        </section>
      )}
      <AiAssistantsBlock />
    </div>
  );
}
