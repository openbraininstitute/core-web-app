'use client';

import {
  ArrowLeftOutlined,
  DeleteFilled,
  LoadingOutlined,
  PlusOutlined,
  SendOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { List, Table } from 'antd';
import { compact, filter, map, sortBy, uniqBy } from 'es-toolkit/compat';
import { useSession } from 'next-auth/react';
import { type SVGProps, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { match } from 'ts-pattern';
import { z } from 'zod';

import { errorMessage } from '@/api/workspace-manager/errors';
import { cancelInvite } from '@/api/workspace-manager/queries/invite';
import {
  getVirtualLab,
  getVirtualLabInvites,
  getVirtualLabMembers,
  inviteToVirtualLab,
} from '@/api/workspace-manager/queries/virtual-lab';
import { Role } from '@/api/workspace-manager/types/schema';
import { useAppNotification } from '@/components/notification';
import { MemberAvatarCasual } from '@/components/VirtualLab/create-entity-flows/common/member-avatar';
import { useWorkspaceMembership } from '@/hooks/use-user-membership';
import { Button as UiButton } from '@/ui/molecules/button';
import { XInput } from '@/ui/segments/profile/sections/profile-form/elements';
import { GhostRoundedIconButton } from '@/ui/segments/workspaces/space-manager/sections/elements';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';
import { extractInitials } from '@/util/slugify';
import { classNames } from '@/util/utils';
import { cn } from '@/utils/css-class';

import type { ColumnType } from 'antd/es/table';
import type { TInvite, TMember, TRole } from '@/api/workspace-manager/types/schema';

type TTeamRow = TMember | TInvite;

const isMember = (row: TTeamRow): row is TMember => 'userId' in row;
const rowKey = (row: TTeamRow) => (isMember(row) ? row.userId : row.uuid);

function rowName(row: TTeamRow): string {
  if (!isMember(row)) return row.email;
  return compact([row.firstName, row.lastName]).join(' ') || row.username || (row.email ?? '');
}

const emailSchema = z.email('Email is not valid').min(3, 'Email is required');

function MailRemove(props: SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" {...props}>
      <title>Mail Remove</title>
      <g
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      >
        <path d="m7 7.5l2.942 1.74c1.715 1.014 2.4 1.014 4.116 0L17 7.5" />
        <path d="M21.993 11c.012-.826.009-.649-.009-1.476c-.065-3.065-.098-4.598-1.229-5.733c-1.131-1.136-2.705-1.175-5.854-1.254a115 115 0 0 0-5.802 0c-3.149.079-4.723.118-5.854 1.254c-1.131 1.135-1.164 2.668-1.23 5.733a69 69 0 0 0 0 2.952c.066 3.065.099 4.598 1.23 5.733c1.131 1.136 2.705 1.175 5.854 1.254q1.454.037 2.901.037m3-5l3.5 3.5m0 0l3.5 3.5M18.5 18L15 21.5m3.5-3.5l3.5-3.5" />
      </g>
    </svg>
  );
}

const Steps = {
  InviteMember: 'invite-member',
  ListingMembers: 'listing-members',
} as const;

type Step = (typeof Steps)[keyof typeof Steps] | null;

type InvitePayload = {
  email: string;
  role: TRole;
};

type InviteMemberStepProps = {
  onBack: () => void;
  virtualLabId: string;
};

function EmailInput({
  index,
  value,
  onChange,
  disabled,
  inviteList,
}: {
  index: number;
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
  inviteList: Array<InvitePayload>;
}) {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (value.trim() !== '') {
      const result = emailSchema.safeParse(value);
      if (!result.success) {
        const issue = result.error.issues.at(0);
        setError(issue?.message ?? 'Invalid input');
      } else {
        setError(null);
      }
    }
  }, [value]);

  useEffect(() => {
    const duplicates = map(
      filter(
        inviteList,
        (o) => o.email.toLowerCase() === value.toLowerCase() && value.trim() !== ''
      ),
      (item) => inviteList.indexOf(item)
    );

    if (duplicates.filter((p) => p !== index).length > 0) {
      setError('This email address is already added. Please remove duplicates.');
    } else {
      setError(null);
    }
  }, [inviteList, value, index]);

  return (
    <div>
      <XInput
        id="email"
        data-testid="virtual-lab-admin-invite-email"
        size="large"
        autoComplete="off"
        placeholder="Enter email address..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        status={error ? 'error' : undefined}
        className={cn('placeholder:text-sm! placeholder:text-gray-400! placeholder:font-light')}
        disabled={disabled}
      />
      {error && <small style={{ color: 'red', marginTop: 4 }}>{error}</small>}
    </div>
  );
}

function InviteMembers({ onBack, virtualLabId }: InviteMemberStepProps) {
  const queryClient = useQueryClient();
  const { error: notifyError, success: notifySuccess } = useAppNotification();
  const [inviteList, setInviteList] = useState<Array<InvitePayload>>([
    { email: '', role: Role.Admin },
  ]);
  const inviteListScrollRef = useRef<HTMLDivElement>(null);
  const prevInviteCountRef = useRef(inviteList.length);

  useLayoutEffect(() => {
    const nextLen = inviteList.length;
    const el = inviteListScrollRef.current;
    if (nextLen > prevInviteCountRef.current && el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
    prevInviteCountRef.current = nextLen;
  }, [inviteList.length]);

  const addEmailField = () => {
    setInviteList((prev) => [...prev, { email: '', role: Role.Admin }]);
  };

  const removeEmailField = (index: number) => {
    setInviteList((prev) => prev.filter((_, i) => i !== index));
  };

  const updateInvite = (index: number, field: keyof InvitePayload, value: string) => {
    setInviteList((prev) =>
      prev.map((invite, i) => (i === index ? { ...invite, [field]: value } : invite))
    );
  };

  const inviteUsers = async () => {
    const validInvites = inviteList.filter(
      (invite) => invite.email && emailSchema.safeParse(invite.email).success
    );
    return Promise.allSettled(
      validInvites.map(({ email }) =>
        inviteToVirtualLab({ virtualLabId, body: { email, role: Role.Admin } })
      )
    );
  };

  const mutate = useMutation({
    mutationFn: inviteUsers,
    onSuccess: (data) => {
      const requestedInvites = inviteList.filter(
        (invite) => invite.email && emailSchema.safeParse(invite.email).success
      );
      const failedInvites = data.flatMap((result, idx) =>
        result.status === 'rejected'
          ? [{ email: requestedInvites[idx]?.email, reason: errorMessage(result.reason) }]
          : []
      );
      const failedList = (
        <ul className="text-primary-8">
          {failedInvites.map((invite) => (
            <li className="list-decimal" key={invite.email}>
              {invite.email}: {invite.reason}
            </li>
          ))}
        </ul>
      );
      if (failedInvites.length && requestedInvites.length !== failedInvites.length) {
        notifyError({
          message: `Some invitations were sent successfully, but a few may not have been delivered:`,
          description: failedList,
          placement: 'topRight',
          key: 'send-invites-partial',
        });
      } else if (failedInvites.length === requestedInvites.length) {
        notifyError({
          message: 'Failed to send invitations. Please try again.',
          description: failedList,
          placement: 'topRight',
          key: 'send-invites-error',
        });
      } else {
        notifySuccess({
          message: `${requestedInvites.length} invitation(s) sent successfully!`,
          placement: 'topRight',
          key: 'send-invites-success',
        });
        setInviteList([{ email: '', role: Role.Admin }]);
        onBack();
      }
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({
        queryKey: workspaceManagerKeys.labInvites(virtualLabId),
      });
    },
  });

  const userToInviteCount = inviteList.filter(
    (invite) => invite.email && emailSchema.safeParse(invite.email).success
  ).length;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3.5 rounded-2xl bg-white w-full pb-7 px-4 pt-0">
      <div className="shrink-0 pt-5">
        <GhostRoundedIconButton
          icon={<ArrowLeftOutlined />}
          label="Administrators"
          classNames={{ label: 'font-semibold', root: 'hover:bg-gray-100' }}
          onClick={onBack}
          iconPosition="start"
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col border border-gray-100 rounded-2xl px-4">
        <div className="mx-auto flex w-full max-w-3xl shrink-0 items-center justify-between px-2 py-4 pb-8">
          <h2 className="text-xl font-semibold text-primary-9 ">
            Invite new administrators to virtual lab
            <div className="flex items-center gap-2">
              <small className="text-sm font-light text-primary-9">
                <span className="font-bold">
                  {
                    uniqBy(
                      inviteList.filter(
                        (invite) => invite.email && emailSchema.safeParse(invite.email).success
                      ),
                      'email'
                    ).length
                  }
                </span>
                <span className="ml-1">invitation(s) ready</span>
              </small>
            </div>
          </h2>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div
            ref={inviteListScrollRef}
            className="secondary-scrollbar mx-auto min-h-0 flex-1 w-full max-w-3xl overflow-y-auto overscroll-contain"
          >
            <List
              id="virtual-lab-list-users"
              data-testid="virtual-lab-list-users"
              dataSource={inviteList}
              className="text-white mr-1 px-4"
              renderItem={(invite, index) => (
                <List.Item key={index} className="border-primary-7 bg-white py-3!">
                  <div className="flex w-full items-start justify-start gap-3">
                    <div className="flex-1">
                      <EmailInput
                        index={index}
                        value={invite.email}
                        onChange={(v) => updateInvite(index, 'email', v)}
                        disabled={mutate.isPending}
                        inviteList={inviteList}
                      />
                    </div>
                    <div className="self-stretch flex items-center justify-center">
                      <UiButton
                        type="button"
                        variant="icon"
                        size="md"
                        rounded
                        onClick={() => removeEmailField(index)}
                        disabled={mutate.isPending || inviteList.length === 1}
                        className={cn(
                          'border border-gray-200 disabled:cursor-pointer cursor-pointer disabled:pointer-events-none',
                          'hover:bg-neutral-1/20 hover:text-destructive p-2 text-primary-9'
                        )}
                      >
                        <DeleteFilled className="text-lg" />
                      </UiButton>
                    </div>
                  </div>
                </List.Item>
              )}
            />
          </div>
          <div className="mx-auto flex w-full max-w-3xl shrink-0 justify-end py-4">
            <GhostRoundedIconButton
              icon={<PlusOutlined />}
              label="Add administrator"
              iconPosition="start"
              onClick={addEmailField}
              data-testid="virtual-lab-admin-invite-add-btn"
              disabled={mutate.isPending}
              classNames={{ root: 'w-max' }}
            />
          </div>
        </div>
      </div>

      <div className="mx-auto mt-auto flex w-full max-w-3xl shrink-0 items-center justify-end">
        <div className="flex gap-3 self-end">
          <GhostRoundedIconButton label="Cancel" onClick={onBack} disabled={mutate.isPending} />
          <GhostRoundedIconButton
            icon={
              mutate.isPending ? <LoadingOutlined spin /> : <SendOutlined className="-rotate-45" />
            }
            label={`Send ${userToInviteCount} invitation(s)`}
            onClick={() => mutate.mutateAsync()}
            data-testid="virtual-lab-admin-invite-send-btn"
            disabled={mutate.isPending || !inviteList.some((invite) => invite.email)}
            classNames={{
              root: 'bg-primary-9 text-white hover:bg-primary-8 group',
              label: 'text-white',
              iconWrapper: 'bg-primary-9 text-white! group-hover:bg-primary-8!',
            }}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * only the owner and admins may cancel pending invites; everyone else sees nothing
 */
function CancelInvitation({
  row,
  virtualLabId,
  canManage,
}: {
  row: TTeamRow;
  virtualLabId: string;
  canManage: boolean;
}) {
  const queryClient = useQueryClient();
  const { error: notifyError, success: notifySuccess } = useAppNotification();

  const cancelInviteMutation = useMutation({
    mutationFn: () => cancelInvite({ inviteId: rowKey(row) }),
    onMutate: () => {
      const tr = document.querySelector(`tr[data-row-key="${rowKey(row)}"]`);
      if (tr) {
        tr.classList.add('ant-table-row-remove');
      }
      return { tr };
    },
    onError: (error, _v, ctx) => {
      notifyError({
        message: errorMessage(
          error,
          'Failed to cancel invite. Please try again or contact support if the issue persists.'
        ),
        placement: 'topRight',
        key: 'user-cancel-invite',
      });
      if (ctx?.tr) {
        ctx.tr.classList.remove('ant-table-row-remove');
      }
    },
    async onSuccess() {
      notifySuccess({
        message: (
          <>
            Invite for <strong className="text-primary-8">{row.email}</strong> cancelled
            successfully
          </>
        ),
        placement: 'topRight',
        key: 'user-cancel-invite',
      });
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({
        queryKey: workspaceManagerKeys.labInvites(virtualLabId),
      });
    },
  });

  if (!canManage || isMember(row)) return null;

  return (
    <div className="flex w-full flex-col items-end justify-end text-right">
      <GhostRoundedIconButton
        icon={
          cancelInviteMutation.isPending ? (
            <LoadingOutlined spin />
          ) : (
            <MailRemove className="size-6!" />
          )
        }
        label="Cancel invitation"
        size="md"
        onClick={() => cancelInviteMutation.mutateAsync()}
        disabled={cancelInviteMutation.isPending}
        classNames={{ root: 'w-max group' }}
      />
    </div>
  );
}

type ListingStepProps = {
  onInviteMemberClick: () => void;
  virtualLabId: string;
};

function ListingMembers({ onInviteMemberClick, virtualLabId }: ListingStepProps) {
  const { data } = useSession();
  const { isVirtualLabAdmin } = useWorkspaceMembership({ virtualLabId });
  const tableSlotRef = useRef<HTMLDivElement>(null);
  const [tableBodyScrollY, setTableBodyScrollY] = useState<number>();

  const { data: lab } = useQuery({
    queryKey: workspaceManagerKeys.labDetail(virtualLabId),
    queryFn: () => getVirtualLab({ virtualLabId }),
  });
  const { data: memberPage, isLoading: membersLoading } = useQuery({
    queryKey: workspaceManagerKeys.labMembers(virtualLabId, { limit: 100 }),
    queryFn: () => getVirtualLabMembers({ virtualLabId, limit: 100 }),
  });
  const { data: invitePage, isLoading: invitesLoading } = useQuery({
    queryKey: workspaceManagerKeys.labInvites(virtualLabId, { limit: 100 }),
    queryFn: () => getVirtualLabInvites({ virtualLabId, limit: 100 }),
  });
  const isLoading = membersLoading || invitesLoading;

  const ownerId = lab?.ownerId;
  const members = memberPage?.items;
  const invites = invitePage?.items;
  const isOwner = Boolean(ownerId) && data?.user.id === ownerId;
  const canManage = isOwner || isVirtualLabAdmin;

  const columns: Array<ColumnType<TTeamRow>> = useMemo(
    () => [
      {
        title: 'name',
        dataIndex: 'name',
        key: 'name',
        render: (_: string, record: TTeamRow, indx) => (
          <div className="flex w-full min-w-0 items-center justify-between gap-4">
            <div className="flex min-w-0 flex-1 items-start justify-start">
              <MemberAvatarCasual
                withEmail
                isOwner={isMember(record) && ownerId === record.userId}
                shape={record.role === Role.Admin ? 'square' : 'circle'}
                key={`vlab-avatar-${rowKey(record)}`}
                index={indx}
                size="small"
                layout="horizontal"
                id={rowKey(record)}
                email={record.email ?? ''}
                role={record.role}
                pending={!isMember(record)}
                name={rowName(record)}
                initials={extractInitials(rowName(record))}
                pendingIcon={{
                  envelop: '#90a1b9',
                  halfCircle: '#002766',
                }}
                cls={{
                  text: classNames(
                    'text-primary-9! w-full',
                    isMember(record) ? 'font-bold' : 'font-light'
                  ),
                  email: 'text-primary-8!',
                }}
              />
            </div>
            <div className="shrink-0">
              <CancelInvitation virtualLabId={virtualLabId} row={record} canManage={canManage} />
            </div>
          </div>
        ),
      },
    ],
    [ownerId, virtualLabId, canManage]
  );

  const orderedUsers = useMemo<Array<TTeamRow>>(
    () => [
      ...sortBy(members ?? [], [
        (member) => (member.userId === ownerId ? 0 : 1),
        (member) => (member.userId === data?.user.id ? 0 : 1),
        (member) => (member.role === Role.Admin ? 0 : 1),
      ]),
      ...(invites ?? []),
    ],
    [members, invites, ownerId, data?.user.id]
  );

  useLayoutEffect(() => {
    const el = tableSlotRef.current;
    if (!el) return;

    const measure = (contentHeight: number) => {
      const h = Math.floor(contentHeight);
      setTableBodyScrollY(h > 12 ? Math.max(80, h - 4) : undefined);
    };

    measure(el.getBoundingClientRect().height);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      measure(entry.contentRect.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      className="flex h-full min-h-0 flex-col rounded-2xl bg-white w-full p-7 px-0"
      id="team-members-container"
      data-testid="team-members-container"
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-2 w-full mb-8">
        <div ref={tableSlotRef} className="flex min-h-0 flex-1 flex-col overflow-hidden w-full">
          <Table
            id="team-members-table"
            bordered={false}
            loading={isLoading}
            dataSource={orderedUsers}
            pagination={false}
            columns={columns}
            showHeader={false}
            size="middle"
            rowKey={rowKey}
            rootClassName={cn(
              '[&_.ant-spin-blur]:opacity-0',
              '[&_.ant-table-wrapper]:bg-white!',
              '[&_#team-members-table]:bg-white!'
            )}
            className={cn(
              'h-full min-h-0',
              '[&_.ant-table]:bg-white!',
              '[&_.ant-table-tbody>tr]:transition-all [&_.ant-table-tbody>tr]:duration-1000',
              '[&_.ant-table-tbody>tr.ant-table-row-remove]:h-0 [&_.ant-table-tbody>tr.ant-table-row-remove]:opacity-40',
              '[&_.ant-table-body]:secondary-scrollbar! [&_.ant-table-body]:pr-3',
              '[&_.ant-table-placeholder]:bg-white!',
              '[&_.ant-table-container]:h-full [&_.ant-table-container]:min-h-0',
              '[&_.ant-empty-description]:text-primary-9!',
              '[&_.ant-table-cell]:bg-white!'
            )}
            scroll={{
              y: tableBodyScrollY ?? 'calc(100vh - 40rem)',
            }}
          />
        </div>
      </div>
      {isVirtualLabAdmin && (
        <div className="flex justify-end w-full mt-auto px-7">
          <GhostRoundedIconButton
            icon={<PlusOutlined />}
            label="Add administrator"
            onClick={onInviteMemberClick}
            data-testid="add-administrator-btn"
            classNames={{ root: 'w-max' }}
          />
        </div>
      )}
    </div>
  );
}

export function TeamTable({ virtualLabId }: { virtualLabId: string }) {
  const [currentStep, setCurrentStep] = useState<Step>(Steps.ListingMembers);

  const handleInviteMemberClick = () => setCurrentStep(Steps.InviteMember);
  const handleBackToListing = () => setCurrentStep(Steps.ListingMembers);

  return match(currentStep)
    .with(Steps.ListingMembers, () => (
      <div className="flex h-full min-h-0 flex-col">
        <ListingMembers onInviteMemberClick={handleInviteMemberClick} virtualLabId={virtualLabId} />
      </div>
    ))
    .with(Steps.InviteMember, () => (
      <div className="animate-fade-in flex h-full min-h-0 flex-col">
        <InviteMembers onBack={handleBackToListing} virtualLabId={virtualLabId} />
      </div>
    ))
    .otherwise(() => null);
}

export default TeamTable;
