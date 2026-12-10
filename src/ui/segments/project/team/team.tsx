'use client';

import { useSuspenseQueries } from '@tanstack/react-query';
import { useState } from 'react';
import { match } from 'ts-pattern';

import {
  getProject,
  getProjectInvites,
  getProjectMembers,
} from '@/api/workspace-manager/queries/project';
import { getVirtualLab, getVirtualLabMembers } from '@/api/workspace-manager/queries/virtual-lab';
import { allPages } from '@/api/workspace-manager/utils';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { InviteMembers } from '@/ui/segments/project/team/team-invitation';
import { ListingMembers } from '@/ui/segments/project/team/team-listing';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

const StepDict = {
  Listing: 'listing',
  AddMember: 'add-member',
} as const;

type TStepDict = (typeof StepDict)[keyof typeof StepDict];

export function TeamManager() {
  const { virtualLabId, projectId } = useWorkspace();
  const context = { virtualLabId, projectId };
  const [currentStep, setCurrentStep] = useState<TStepDict>(StepDict.Listing);

  const [project, virtualLab, members, invites, labMembers] = useSuspenseQueries({
    queries: [
      {
        queryKey: workspaceManagerKeys.projectDetail(context),
        queryFn: () => getProject({ context }),
      },
      {
        queryKey: workspaceManagerKeys.labDetail(virtualLabId),
        queryFn: () => getVirtualLab({ virtualLabId }),
      },
      {
        queryKey: workspaceManagerKeys.projectMembers(context),
        queryFn: () => allPages((page) => getProjectMembers({ context, ...page })),
      },
      {
        queryKey: workspaceManagerKeys.projectInvites(context),
        queryFn: () => allPages((page) => getProjectInvites({ context, ...page })),
      },
      {
        queryKey: workspaceManagerKeys.labMembers(virtualLabId),
        queryFn: () => allPages((page) => getVirtualLabMembers({ virtualLabId, ...page })),
      },
    ],
  });

  const handleAddMemberClick = () => setCurrentStep(StepDict.AddMember);
  const handleBackToListing = () => setCurrentStep(StepDict.Listing);

  return match(currentStep)
    .with(StepDict.Listing, () => (
      <ListingMembers
        onAddMemberClick={handleAddMemberClick}
        projectOwnerId={project.data.ownerId}
        virtualLabOwnerId={virtualLab.data.ownerId}
        members={members.data.items}
        invites={invites.data.items}
        labMembers={labMembers.data.items}
      />
    ))
    .with(StepDict.AddMember, () => (
      <div className="animate-fade-in h-full">
        <InviteMembers onBack={handleBackToListing} />
      </div>
    ))
    .otherwise(() => null);
}

export default TeamManager;
