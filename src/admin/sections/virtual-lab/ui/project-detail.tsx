'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { match } from 'ts-pattern';

import { Button } from '@/ui/molecules/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/ui/molecules/dropdown-menu';

import { adminQueryKeys } from '../../../query-keys';
import { AdminTabs } from '../../../shared/admin-tabs';
import { Detail, DetailId, DetailList } from '../../../shared/detail-list';
import { DESCRIPTION_FIELD, FormModal, NAME_FIELD } from '../../../shared/form-modal';
import { formatDateTime } from '../../../shared/format';
import { Loaded } from '../../../shared/load-state';
import { PageHeader } from '../../../shared/page-header';
import { AdminLink, adminHref } from '../../../shell/admin-link';
import { CapabilityGate, useCapability } from '../../../shell/capability-gate';
import { TAB_PARAMS } from '../../accounting/helpers';
import { AccountStatusDialog } from '../../accounting/ui/account-status';
import { JournalTab } from '../../accounting/ui/journal-tab';
import { ProjectCredits, RecentJobs } from '../../accounting/ui/project-credits';
import { useLabCredits } from '../../accounting/ui/queries';
import { UsageTab } from '../../accounting/ui/usage-tab';
import {
  changeProjectMemberRole,
  deleteProject,
  getProject,
  getProjectMembers,
  removeProjectMember,
  restoreProject,
  updateProject,
} from '../api/admin';
import { LABS_HREF } from '../helpers';
import { MembersGrid } from './members-grid';
import { useTenancyWrite } from './use-tenancy-write';

import type { AdminProject, AdminProjectUpdate } from '../api/admin-types';

const ProjectDialog = {
  Edit: 'edit',
  Delete: 'delete',
  Restore: 'restore',
  Status: 'status',
} as const;
type TProjectDialog = (typeof ProjectDialog)[keyof typeof ProjectDialog];

function ProjectActions({ project }: { project: AdminProject }) {
  const [open, setOpen] = useState<TProjectDialog | null>(null);
  const close = () => setOpen(null);
  const canEdit = useCapability('virtualLab.admin');
  const canChangeAccount = useCapability('accounting.write');
  const credits = useLabCredits(project.virtual_lab_id, canChangeAccount);
  const [labAccount] = credits.data ?? [];
  const account = credits.data?.find(({ id }) => id === project.id);

  const editWrite = useTenancyWrite({
    write: (update: AdminProjectUpdate) => updateProject(project.id, update),
    done: 'Project updated',
    failed: "Couldn't update the project",
    onSuccess: close,
  });
  const deleteWrite = useTenancyWrite({
    write: () => deleteProject(project.id),
    done: 'Project deleted',
    failed: "Couldn't delete the project",
    onSuccess: close,
  });
  const restoreWrite = useTenancyWrite({
    write: () => restoreProject(project.id),
    done: 'Project restored',
    failed: "Couldn't restore the project",
    onSuccess: close,
  });

  if (!canEdit && !account) return null;

  return (
    <>
      {canEdit && !project.deleted && (
        <Button rounded variant="outline" size="sm" onClick={() => setOpen(ProjectDialog.Edit)}>
          Edit
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button rounded variant="outline" size="sm">
            More
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {account && (
            <DropdownMenuItem
              disabled={!account.enabled && !labAccount.enabled}
              onSelect={() => setOpen(ProjectDialog.Status)}
            >
              {match({ enabled: account.enabled, labEnabled: labAccount.enabled })
                .with({ enabled: true }, () => 'Disable account')
                .with({ labEnabled: true }, () => 'Enable account')
                .otherwise(() => 'Enable the lab first')}
            </DropdownMenuItem>
          )}
          {canEdit && project.deleted && (
            <DropdownMenuItem onSelect={() => setOpen(ProjectDialog.Restore)}>
              Restore
            </DropdownMenuItem>
          )}
          {canEdit && !project.deleted && (
            <DropdownMenuItem variant="destructive" onSelect={() => setOpen(ProjectDialog.Delete)}>
              Delete
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {open === ProjectDialog.Status && account && (
        <AccountStatusDialog account={account} projects={0} onClose={close} />
      )}
      {open === ProjectDialog.Edit && (
        <FormModal<{ name: string; description?: string }>
          title="Edit project"
          fields={[NAME_FIELD, DESCRIPTION_FIELD]}
          initialValues={{ name: project.name, description: project.description ?? undefined }}
          okText="Save"
          pending={editWrite.isPending}
          onSubmit={(update) => editWrite.mutate(update)}
          onClose={close}
        />
      )}
      {open === ProjectDialog.Delete && (
        <FormModal
          title={`Delete ${project.name}?`}
          description="Its members lose access until it's restored. You can restore it from this page."
          fields={[]}
          okText="Delete project"
          danger
          pending={deleteWrite.isPending}
          onSubmit={() => deleteWrite.mutate(undefined)}
          onClose={close}
        />
      )}
      {open === ProjectDialog.Restore && (
        <FormModal
          title={`Restore ${project.name}?`}
          description="Its members get access back. This fails if its lab is deleted, or if a live project in the lab has the same name."
          fields={[]}
          okText="Restore project"
          pending={restoreWrite.isPending}
          onSubmit={() => restoreWrite.mutate(undefined)}
          onClose={close}
        />
      )}
    </>
  );
}

export function ProjectDetail({ projectId }: { projectId: string }) {
  const query = useQuery({
    queryKey: adminQueryKeys.project(projectId),
    queryFn: () => getProject(projectId),
  });

  return (
    <Loaded query={query} what="this project">
      {(project) => <ProjectPage project={project} />}
    </Loaded>
  );
}

function ProjectPage({ project }: { project: AdminProject }) {
  const readsAccounting = useCapability('accounting.admin');
  const labName = project.virtual_lab_name ?? project.virtual_lab_id;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={project.name}
        id={project.id}
        parent={[
          { label: 'Virtual labs', href: LABS_HREF },
          { label: labName, href: adminHref('vlab', project.virtual_lab_id) },
        ]}
        deleted={project.deleted}
        actions={<ProjectActions project={project} />}
      >
        {project.deleted &&
          project.deleted_at &&
          `Deleted on ${formatDateTime(project.deleted_at)}.`}
      </PageHeader>
      <AdminTabs
        resets={TAB_PARAMS}
        tabs={[
          {
            key: 'overview',
            label: 'Overview',
            content: (
              <div className="grid items-start gap-4 xl:grid-cols-2">
                <DetailList>
                  <Detail label="Description">{project.description}</Detail>
                  <Detail label="Project ID">
                    <DetailId>{project.id}</DetailId>
                  </Detail>
                  <Detail label="Virtual lab">
                    <AdminLink
                      kind="vlab"
                      id={project.virtual_lab_id}
                      label={project.virtual_lab_name}
                    />
                  </Detail>
                  <Detail label="Owner">
                    <AdminLink kind="user" id={project.owner_id} />
                  </Detail>
                  <Detail label="Created">{formatDateTime(project.created_at)}</Detail>
                  <Detail label="Updated">
                    {project.updated_at && formatDateTime(project.updated_at)}
                  </Detail>
                </DetailList>
                <CapabilityGate need="accounting.admin">
                  <div className="flex flex-col gap-4">
                    <ProjectCredits
                      vlabId={project.virtual_lab_id}
                      projectId={project.id}
                      labName={labName}
                    />
                    <RecentJobs vlabId={project.virtual_lab_id} projectId={project.id} />
                  </div>
                </CapabilityGate>
              </div>
            ),
          },
          {
            key: 'members',
            label: 'Members',
            content: project.deleted ? (
              <p className="text-neutral-4">The API doesn't list members of a deleted project.</p>
            ) : (
              <MembersGrid
                place="this project"
                what="members"
                ownerId={project.owner_id}
                queryKey={adminQueryKeys.projectMembers(project.id)}
                load={() => getProjectMembers(project.id)}
                changeRole={(userId, newRole) =>
                  changeProjectMemberRole(project.id, userId, newRole)
                }
                remove={(userId) => removeProjectMember(project.id, userId)}
              />
            ),
          },
          {
            key: 'usage',
            label: 'Usage',
            hidden: !readsAccounting,
            content: <UsageTab vlabId={project.virtual_lab_id} projectId={project.id} />,
          },
          {
            key: 'journal',
            label: 'Journal',
            hidden: !readsAccounting,
            content: <JournalTab vlabId={project.virtual_lab_id} projectId={project.id} />,
          },
        ]}
      />
    </div>
  );
}
