import { RedirectType, redirect } from 'next/navigation';
import { match, P } from 'ts-pattern';

import { tryCatch } from '@/api/utils';
import { getSession } from '@/auth-fetch';
import { config } from '@/config';
import { WorkspaceWizard } from '@/ui/segments/app-setup/bootsync-wizard';
import { WizardSteps } from '@/ui/segments/app-setup/helpers';
import { resolveWorkspace } from '@/ui/segments/app-setup/resolve-workspace';
import { parseInternalUrl } from '@/utils/path';

import type { ServerSideComponentProp } from '@/types/common';

export default async function Page({
  searchParams,
}: ServerSideComponentProp<
  null,
  { redirectUrl?: string; showcaseSlug?: string; showcaseSection?: string }
>) {
  const queryParams = await searchParams;
  const session = await getSession();
  const { data: workspace, error } = await tryCatch(resolveWorkspace());

  if (!session || !workspace?.profile) {
    redirect(`/app/log-in`);
  }

  if (!workspace || error) {
    throw new Error('Workspace resolution failed');
  }

  const { virtualLab, project } = workspace;
  const redirectTarget = parseInternalUrl(queryParams.redirectUrl);

  if (virtualLab && project) {
    if (queryParams.showcaseSlug) {
      const section = queryParams.showcaseSection ?? 'description';
      redirect(
        `${config.ROOT_ROUTE}/${virtualLab.uuid}/${project.uuid}/reports/obi-showcase/${queryParams.showcaseSlug}?section=${section}`,
        RedirectType.replace
      );
    } else if (redirectTarget) {
      redirect(
        `${redirectTarget.pathname}${redirectTarget.search}${redirectTarget.hash}`,
        RedirectType.replace
      );
    } else {
      // if the user has already visited a virtual lab/project and stored
      // then forward it first
      if (workspace.recentWorkspace) {
        redirect(
          `${config.ROOT_ROUTE}/${workspace.recentWorkspace.virtualLabUuid}/${workspace.recentWorkspace.projectUuid}`,
          RedirectType.replace
        );
      }
      // if there is no stored recent workspace, redirect to first fetched workspace
      redirect(`${config.ROOT_ROUTE}/${virtualLab.uuid}/${project.uuid}`, RedirectType.replace);
    }
  }

  const content = match({ virtualLab, project })
    .with({ virtualLab: P.nullish }, () => (
      <WorkspaceWizard step={WizardSteps.Identity} resolvedWorkspace={workspace} />
    ))
    .with({ virtualLab: P.nonNullable, project: P.nullish }, () => (
      <WorkspaceWizard step={WizardSteps.Provision} resolvedWorkspace={workspace} />
    ))
    .otherwise(() => null);

  return content;
}
