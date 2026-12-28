'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { match, P } from 'ts-pattern';

import { SubscriptionStatus } from '@/api/virtual-lab-svc/queries/types';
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
import {
  DESCRIPTION_FIELD,
  FormModal,
  NAME_FIELD,
  typedNameField,
} from '../../../shared/form-modal';
import { FormFieldKind } from '../../../shared/form-props';
import { formatDateTime } from '../../../shared/format';
import { Loaded } from '../../../shared/load-state';
import { PageHeader } from '../../../shared/page-header';
import { useAdminWrite } from '../../../shared/use-admin-write';
import { AdminLink } from '../../../shell/admin-link';
import { CapabilityGate, useCapability } from '../../../shell/capability-gate';
import { creditAccountOf, TAB_PARAMS } from '../../accounting/helpers';
import { CreditAccountKind } from '../../accounting/types';
import { AccountStatusDialog, AccountStatusItem } from '../../accounting/ui/account-status';
import { JournalTab } from '../../accounting/ui/journal-tab';
import { LabAccountingBilling, LabDiscount } from '../../accounting/ui/lab-billing';
import { LabCredits } from '../../accounting/ui/lab-credits';
import { useAccount } from '../../accounting/ui/queries';
import { RecentActivity } from '../../accounting/ui/recent-activity';
import { UsageTab } from '../../accounting/ui/usage-tab';
import { deleteLab, getLab, listSubscriptions, updateComputeCell, updateLab } from '../api/admin';
import { LABS_HREF, planText } from '../helpers';
import { LabDialog } from '../types';
import { Billing } from './billing';
import { LabMembers } from './lab-members';
import { ProjectsGrid } from './projects-grid';
import { useTenancyWrite } from './use-tenancy-write';

import type { AdminLab, AdminLabUpdate, ComputeCell } from '../api/admin-types';
import type { TLabDialog } from '../types';

const COMPUTE_CELLS: { value: ComputeCell; label: string }[] = [
  { value: 'cell_a', label: 'Cell A' },
  { value: 'cell_b', label: 'Cell B' },
];

function LabPlan({ lab }: { lab: AdminLab }) {
  const query = useQuery({
    queryKey: adminQueryKeys.labPlan(lab.id),
    queryFn: ({ signal }) =>
      listSubscriptions(
        { virtual_lab_id: lab.id, status: SubscriptionStatus.ACTIVE, page: 1, page_size: 1 },
        signal
      ),
    enabled: !lab.course,
  });
  return match({ course: !!lab.course, query })
    .with({ course: true }, () => 'None: a course lab has no plan')
    .with({ query: { isError: true } }, () => (
      <span className="text-neutral-4">Couldn't load the plan</span>
    ))
    .with({ query: { data: P.select(P.nonNullable) } }, (paged) => planText(paged.data))
    .otherwise(() => <span className="text-neutral-4">Loading</span>);
}

function LabOverview({ lab }: { lab: AdminLab }) {
  return (
    <DetailList>
      <Detail label="Description">{lab.description}</Detail>
      <Detail label="Plan">
        <LabPlan lab={lab} />
      </Detail>
      <CapabilityGate need="accounting.admin">
        <Detail label="Discount">
          <LabDiscount vlabId={lab.id} />
        </Detail>
      </CapabilityGate>
      <Detail label="Lab ID">
        <DetailId>{lab.id}</DetailId>
      </Detail>
      <Detail label="Owner">
        <AdminLink kind="user" id={lab.owner_id} />
      </Detail>
      <Detail label="Entity">{lab.entity}</Detail>
      <Detail label="Reference email">
        {lab.reference_email &&
          `${lab.reference_email} (${lab.email_verified ? 'verified' : 'unverified'})`}
      </Detail>
      <Detail label="Compute cell">{lab.compute_cell}</Detail>
      {lab.course && (
        <CapabilityGate need="education.admin">
          <Detail label="Course">
            <AdminLink kind="course" id={lab.course.id} />
          </Detail>
        </CapabilityGate>
      )}
      <Detail label="Projects">{lab.projects_count}</Detail>
      <Detail label="Created">{formatDateTime(lab.created_at)}</Detail>
      <Detail label="Updated">{lab.updated_at && formatDateTime(lab.updated_at)}</Detail>
    </DetailList>
  );
}

function LabActions({ lab }: { lab: AdminLab }) {
  const router = useRouter();
  const [open, setOpen] = useState<TLabDialog | null>(null);
  const close = () => setOpen(null);
  const canEdit = useCapability('virtualLab.admin');
  const canMoveCredits = useCapability('accounting.write');
  const account = useAccount(canMoveCredits ? lab.id : undefined);
  const labAccount =
    account.data && creditAccountOf(account.data, CreditAccountKind.Lab, 'Lab account');

  const editWrite = useTenancyWrite({
    write: (update: AdminLabUpdate) => updateLab(lab.id, update),
    done: 'Lab updated',
    failed: "Couldn't update the lab",
    onSuccess: close,
  });
  const cellWrite = useAdminWrite({
    write: (cell: ComputeCell) => updateComputeCell(lab.id, cell),
    done: 'Compute cell changed',
    failed: "Couldn't change the compute cell",
    onSuccess: close,
    refreshes: adminQueryKeys.lab(lab.id),
  });
  const deleteWrite = useTenancyWrite({
    write: () => deleteLab(lab.id),
    done: 'Lab deleted',
    failed: "Couldn't delete the lab",
    onSuccess: () => router.push(LABS_HREF),
  });

  if (!canEdit && !labAccount) return null;

  return (
    <>
      {canEdit && (
        <Button rounded variant="outline" size="sm" onClick={() => setOpen(LabDialog.Edit)}>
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
          {canEdit && (
            <DropdownMenuItem onSelect={() => setOpen(LabDialog.Cell)}>
              Change compute cell
            </DropdownMenuItem>
          )}
          {labAccount && (
            <AccountStatusItem
              account={labAccount}
              labEnabled
              onSelect={() => setOpen(LabDialog.Status)}
            />
          )}
          {canEdit && (
            <DropdownMenuItem variant="destructive" onSelect={() => setOpen(LabDialog.Delete)}>
              Delete
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {open === LabDialog.Status && labAccount && (
        <AccountStatusDialog account={labAccount} onClose={close} />
      )}
      {open === LabDialog.Edit && (
        <FormModal<{
          name: string;
          description?: string;
          reference_email?: string;
          entity?: string;
        }>
          title="Edit virtual lab"
          fields={[
            NAME_FIELD,
            DESCRIPTION_FIELD,
            {
              name: 'reference_email',
              label: 'Reference email',
              rules: [{ type: 'email', message: 'Enter a valid email' }],
            },
            {
              name: 'entity',
              label: 'Entity',
              rules: [{ required: true, whitespace: true, message: 'Give an entity' }],
            },
          ]}
          initialValues={{
            name: lab.name,
            description: lab.description,
            reference_email: lab.reference_email ?? undefined,
            entity: lab.entity,
          }}
          okText="Save"
          pending={editWrite.isPending}
          // The API validates the email, so a blank one has to go as null, which clears it.
          onSubmit={({ reference_email: email, ...update }) =>
            editWrite.mutate({ ...update, reference_email: email || null })
          }
          onClose={close}
        />
      )}
      {open === LabDialog.Cell && (
        <FormModal<{ compute_cell: ComputeCell }>
          title="Change compute cell"
          description="Decides where this lab's jobs start from now on. Jobs already running stay where they are."
          fields={[
            {
              name: 'compute_cell',
              label: 'Compute cell',
              kind: FormFieldKind.Select,
              options: COMPUTE_CELLS,
            },
          ]}
          initialValues={{ compute_cell: lab.compute_cell }}
          okText="Change"
          pending={cellWrite.isPending}
          onSubmit={({ compute_cell: cell }) =>
            cell === lab.compute_cell ? close() : cellWrite.mutate(cell)
          }
          onClose={close}
        />
      )}
      {open === LabDialog.Delete && (
        <FormModal<{ name: string }>
          title={`Delete ${lab.name}?`}
          description="Its members lose access. The API has no way to restore a lab, so only a database change can undo this."
          fields={[typedNameField(lab.name, 'lab')]}
          okText="Delete lab"
          danger
          pending={deleteWrite.isPending}
          onSubmit={() => deleteWrite.mutate(undefined)}
          onClose={close}
        />
      )}
    </>
  );
}

export function VlabHub({ vlabId }: { vlabId: string }) {
  const query = useQuery({
    queryKey: adminQueryKeys.lab(vlabId),
    queryFn: () => getLab(vlabId),
  });

  return (
    <Loaded query={query} what="this lab">
      {(lab) => <LabPage lab={lab} />}
    </Loaded>
  );
}

function LabPage({ lab }: { lab: AdminLab }) {
  const readsAccounting = useCapability('accounting.admin');

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={lab.name}
        id={lab.id}
        parent={{ label: 'Virtual labs', href: LABS_HREF }}
        deleted={lab.deleted}
        actions={!lab.deleted && <LabActions lab={lab} />}
      >
        {lab.deleted &&
          `Deleted${lab.deleted_at ? ` on ${formatDateTime(lab.deleted_at)}` : ''}. The API has no way to restore a lab.`}
      </PageHeader>
      <AdminTabs
        resets={TAB_PARAMS}
        tabs={[
          {
            key: 'overview',
            label: 'Overview',
            content: (
              <div className="grid items-start gap-4 xl:grid-cols-2">
                <LabOverview lab={lab} />
                <CapabilityGate need="accounting.admin">
                  <div className="flex flex-col gap-4">
                    <LabCredits vlabId={lab.id} labName={lab.name} readOnly={lab.deleted} />
                    <RecentActivity accountId={lab.id} />
                  </div>
                </CapabilityGate>
              </div>
            ),
          },
          {
            key: 'members',
            label: 'Admins and pending invites',
            content: <LabMembers lab={lab} />,
          },
          {
            key: 'projects',
            label: 'Projects',
            content: <ProjectsGrid params={{ virtual_lab_id: lab.id, include_deleted: true }} />,
          },
          {
            key: 'usage',
            label: 'Usage',
            hidden: !readsAccounting,
            content: <UsageTab vlabId={lab.id} />,
          },
          {
            key: 'journal',
            label: 'Journal',
            hidden: !readsAccounting,
            content: <JournalTab vlabId={lab.id} />,
          },
          {
            key: 'billing',
            label: 'Billing',
            content: (
              <div className="flex flex-col gap-6">
                <Billing owner={{ virtual_lab_id: lab.id }} />
                <CapabilityGate need="accounting.admin">
                  <LabAccountingBilling vlabId={lab.id} />
                </CapabilityGate>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
