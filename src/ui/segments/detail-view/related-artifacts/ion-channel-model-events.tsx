'use client';

import { useRouter } from 'next/navigation';

import { useWorkspace } from '@/ui/hooks/use-workspace';
import { useSelectEntityClickEvent } from '@/ui/segments/mini-detail-view/event';
import { resolveExploreDetailsPageUrl } from '@/utils/url-builder';

import type { IEModel } from '@/api/entitycore/types';

export default function ICMRelatedArtifactEvents() {
  const ctx = useWorkspace();
  const router = useRouter();

  useSelectEntityClickEvent<IEModel>((event) => {
    if (!event.detail.data) return;

    const { id: entityId, type: dataType } = event.detail.data;
    const detailsUrl = resolveExploreDetailsPageUrl({ ctx, entityId, dataType });

    router.push(detailsUrl);
  });

  return null;
}
