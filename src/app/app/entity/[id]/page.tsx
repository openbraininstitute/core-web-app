import { notFound, redirect } from 'next/navigation';

import { getEntity } from '@/api/entitycore/queries/general/entity';
import { getCircuit } from '@/api/entitycore/queries/model/circuit';
import { EntityTypeDict, type TEntityTypeDict } from '@/api/entitycore/types';
import { CircuitScaleDictionary } from '@/api/entitycore/types/entities/circuit';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { tryCatch } from '@/api/utils';
import { getMyMemberships } from '@/api/workspace-manager/queries/viewer';
import { resolveWorkspace } from '@/ui/segments/app-setup/helpers';
import { resolveExploreDetailsPageUrl } from '@/utils/url-builder';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { WorkspaceContext } from '@/types/common';

async function retrieveCircuit({
  id,
  type,
  context,
}: {
  id: string;
  type: TEntityTypeDict;
  context?: WorkspaceContext;
}) {
  if (type === EntityTypeDict.Circuit) {
    const circuit = await getCircuit({ id, context });

    if (circuit.scale === CircuitScaleDictionary.Single)
      return ExtendedEntitiesTypeDict.SingleNeuronCircuit;
  }
  return type;
}

export default async function EntityDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { data: entity, error: entityError } = await tryCatch(() => getEntity({ id }));

  if (!entity || entityError) notFound();

  let entityType: TExtendedEntitiesTypeDict = entity.type;

  // For public entities use the most recent workspace
  if (entity.authorized_public) {
    const { data: workspace, error: workspaceError } = await tryCatch(resolveWorkspace());
    if (!workspace || workspaceError || !workspace.virtualLab || !workspace.project) notFound();

    const redirectCtx = {
      virtualLabId: workspace.virtualLab.uuid,
      projectId: workspace.project.uuid,
    };

    if (workspace.recentWorkspace) {
      redirectCtx.virtualLabId = workspace.recentWorkspace.virtualLabUuid;
      redirectCtx.projectId = workspace.recentWorkspace.projectUuid;
    }
    // NOTE: circuit with scale "single" needs to be redirected to SingleNeuronCircuit
    // as it has a different details page
    entityType = await retrieveCircuit({ id, type: entity.type });

    const redirectUrl = resolveExploreDetailsPageUrl({
      ctx: redirectCtx,
      entityId: id,
      dataType: entityType,
    });

    redirect(`${redirectUrl}/overview`);
  }

  // Find out the virtual lab for the "authorized_project_id" for private entities
  const { data: memberships, error } = await tryCatch(getMyMemberships);

  if (!memberships || error) notFound();

  const membership = memberships.projects.find(
    (p) => p.projectUuid === entity.authorized_project_id
  );
  if (!membership?.virtualLabUuid) notFound();
  const context = { virtualLabId: membership.virtualLabUuid, projectId: membership.projectUuid };

  if (entity.type === EntityTypeDict.Circuit) {
    entityType = await retrieveCircuit({ id, type: entity.type, context });
  }

  const redirectUrl = resolveExploreDetailsPageUrl({
    ctx: context,
    entityId: id,
    dataType: entityType,
  });

  redirect(`${redirectUrl}/overview`);
}
