'use client';

import { useState } from 'react';
import { match } from 'ts-pattern';

import { ProjectTeamDocument } from '@/api/workspace-manager/gql/graphql';
import { useWorkspaceSuspenseQuery } from '@/api/workspace-manager/hooks';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { InviteMembers } from '@/ui/segments/project/team/team-invitation';
import { ListingMembers } from '@/ui/segments/project/team/team-listing';

const StepDict = {
  Listing: 'listing',
  AddMember: 'add-member',
} as const;

type TStepDict = (typeof StepDict)[keyof typeof StepDict];

export function TeamManager() {
  const { virtualLabId, projectId } = useWorkspace();
  const [currentStep, setCurrentStep] = useState<TStepDict>(StepDict.Listing);

  const { data } = useWorkspaceSuspenseQuery(ProjectTeamDocument, {
    variables: { virtualLabUuid: virtualLabId, projectUuid: projectId },
  });

  const handleAddMemberClick = () => setCurrentStep(StepDict.AddMember);
  const handleBackToListing = () => setCurrentStep(StepDict.Listing);

  return match(currentStep)
    .with(StepDict.Listing, () => (
      <ListingMembers onAddMemberClick={handleAddMemberClick} team={data} />
    ))
    .with(StepDict.AddMember, () => (
      <div className="animate-fade-in h-full">
        <InviteMembers onBack={handleBackToListing} />
      </div>
    ))
    .otherwise(() => null);
}

export default TeamManager;
