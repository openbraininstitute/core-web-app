'use client';

import { useEffect, useRef } from 'react';

import { unwrapPayload } from '@/api/workspace-manager/errors';
import { ActivateEnrolmentDocument } from '@/api/workspace-manager/gql/graphql';
import { useWorkspaceMutation } from '@/api/workspace-manager/hooks';
import { useWorkspaceMembership } from '@/hooks/use-user-membership';
import { useWorkspace } from '@/ui/hooks/use-workspace';

import type { TWorkspaceCache } from '@/api/workspace-manager/types';

export function evictMembershipLists(cache: TWorkspaceCache) {
  const viewer = cache.identify({ __typename: 'Viewer' });
  cache.evict({ id: viewer, fieldName: 'memberships' });
  cache.evict({ id: viewer, fieldName: 'projects' });
  cache.evict({ id: 'ROOT_QUERY', fieldName: 'virtualLabs' });
  cache.gc();
}

export function ActivateEnrolmentsOnLoad() {
  const { virtualLabId } = useWorkspace();
  const { course } = useWorkspaceMembership({ virtualLabId });
  const [activate] = useWorkspaceMutation(ActivateEnrolmentDocument, {
    update: evictMembershipLists,
  });
  const called = useRef(false);

  const courseId = course?.uuid;

  useEffect(() => {
    if (!courseId || called.current) return;
    called.current = true;

    activate({ variables: { input: { courseUuid: courseId } } })
      .then(({ data }) => unwrapPayload(data?.activateEnrolment))
      .catch(() => {
        // biome-ignore lint/suspicious/noConsole: intentional error logging
        console.error('Failed to activate enrolment');
      });
  }, [courseId, activate]);

  return null;
}
