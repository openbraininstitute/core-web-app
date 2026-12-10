'use client';

import {
  ArrowLeftOutlined,
  DeleteFilled,
  LoadingOutlined,
  PlusOutlined,
  SendOutlined,
} from '@ant-design/icons';
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react';
import { List, Table } from 'antd';
import { filter, map, sortBy, uniqBy } from 'es-toolkit/compat';
import { useSession } from 'next-auth/react';
import { type SVGProps, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { match } from 'ts-pattern';
import { z } from 'zod';

import { errorMessage, unwrapPayload } from '@/api/workspace-manager/errors';
import { getFragmentData } from '@/api/workspace-manager/gql';
import {
  LabTeamDocument,
  TeamCancelInviteDocument,
  TeamInviteFragmentDoc,
  TeamInviteMemberDocument,
  TeamMemberFragmentDoc,
} from '@/api/workspace-manager/gql/graphql';
import { useAppNotification } from '@/components/notification';
import { MemberAvatarCasual } from '@/components/VirtualLab/create-entity-flows/common/member-avatar';
import { useWorkspaceMembership } from '@/hooks/use-user-membership';
import { Button as UiButton } from '@/ui/molecules/button';
import { XInput } from '@/ui/segments/profile/sections/profile-form/elements';
import { isMember, rowKey, rowName, type TeamRow } from '@/ui/segments/project/team/team-row';
import { GhostRoundedIconButton } from '@/ui/segments/workspaces/space-manager/sections/elements';
import { extractInitials } from '@/util/slugify';
import { classNames } from '@/util/utils';
import { cn } from '@/utils/css-class';

import type { ColumnType } from 'antd/es/table';
import type { Role } from '@/api/workspace-manager/gql/graphql';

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
  role: Role;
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
  const client = useApolloClient();
  const { error: notifyError, success: notifySuccess } = useAppNotification();
  const [inviteList, setInviteList] = useState<Array<InvitePayload>>([
    { email: '', role: 'ADMIN' },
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
    setInviteList((prev) => [...prev, { email: '', role: 'ADMIN' }]);
  };

  const removeEmailField = (index: number) => {
    setInviteList((prev) => prev.filter((_, i) => i !== index));
  };

  const updateInvite = (index: number, field: keyof InvitePayload, value: string) => {
    setInviteList((prev) =>
      prev.map((invite, i) => (i === index ? { ...invite, [field]: value } : invite))
    );
  };

  const [isSending, setIsSending] = useState(false);

  // Lab invites are for administrators only, as before.
  const inviteUsers = async () => {
    const validInvites = inviteList.filter(
      (invite) => invite.email && emailSchema.safeParse(invite.email).success
    );
    return Promise.allSettled(
      validInvites.map(async ({ email }) => {
        const { data } = await client.mutate({
          mutation: TeamInviteMemberDocument,
          variables: { input: { virtualLabUuid: virtualLabId, email, role: 'ADMIN' } },
        });
        return unwrapPayload(data?.inviteMember);
      })
    );
  };

  const sendInvites = async () => {
    setIsSending(true);
    const requestedInvites = inviteList.filter(
      (invite) => invite.email && emailSchema.safeParse(invite.email).success
    );
    const data = await inviteUsers();
    // the lab's pending invites changed: the team list reads them again
    client.cache.evict({
      id: client.cache.identify({ __typename: 'VirtualLab', uuid: virtualLabId }),
      fieldName: 'invites',
    });
    client.cache.gc();
    setIsSending(false);

    // per email: INVITE_RATE_LIMITED and other payload errors carry the server's wording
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
      // Reset form to single empty invite field after successful submission
      setInviteList([{ email: '', role: 'ADMIN' }]);
      onBack();
    }
  };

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
                        disabled={isSending}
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
                        disabled={isSending || inviteList.length === 1}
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
              disabled={isSending}
              classNames={{ root: 'w-max' }}
            />
          </div>
        </div>
      </div>

      <div className="mx-auto mt-auto flex w-full max-w-3xl shrink-0 items-center justify-end">
        <div className="flex gap-3 self-end">
          <GhostRoundedIconButton label="Cancel" onClick={onBack} disabled={isSending} />
          <GhostRoundedIconButton
            icon={isSending ? <LoadingOutlined spin /> : <SendOutlined className="-rotate-45" />}
            label={`Send ${userToInviteCount} invitation(s)`}
            onClick={sendInvites}
            data-testid="virtual-lab-admin-invite-send-btn"
            disabled={isSending || !inviteList.some((invite) => invite.email)}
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
function CancelInvitation({ row, canManage }: { row: TeamRow; canManage: boolean }) {
  const { error: notifyError, success: notifySuccess } = useAppNotification();

  // Optimistic: the row goes at once and comes back if the server refuses.
  const [cancelInvite, { loading }] = useMutation(TeamCancelInviteDocument, {
    optimisticResponse: {
      cancelInvite: { __typename: 'CancelInvitePayload', invite: null, errors: [] },
    },
    update(cache, { data }) {
      if (data?.cancelInvite.errors.length) return;
      cache.evict({ id: cache.identify({ __typename: 'Invite', uuid: rowKey(row) }) });
      cache.gc();
    },
  });

  const onCancel = async () => {
    try {
      const { data } = await cancelInvite({ variables: { input: { inviteUuid: rowKey(row) } } });
      unwrapPayload(data?.cancelInvite);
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
    } catch (error) {
      notifyError({
        message: errorMessage(error),
        placement: 'topRight',
        key: 'user-cancel-invite',
      });
    }
  };

  if (!canManage || isMember(row)) return null;

  return (
    <div className="flex w-full flex-col items-end justify-end text-right">
      <GhostRoundedIconButton
        icon={loading ? <LoadingOutlined spin /> : <MailRemove className="size-6!" />}
        label="Cancel invitation"
        size="md"
        onClick={onCancel}
        disabled={loading}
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

  const { data: team, loading: isLoading } = useQuery(LabTeamDocument, {
    variables: { virtualLabUuid: virtualLabId },
  });

  const ownerId = team?.virtualLab?.ownerId;
  const members = getFragmentData(TeamMemberFragmentDoc, team?.virtualLab?.members.items);
  const invites = getFragmentData(TeamInviteFragmentDoc, team?.virtualLab?.invites.items);
  const isOwner = Boolean(ownerId) && data?.user.id === ownerId;
  const canManage = isOwner || isVirtualLabAdmin;

  const columns: Array<ColumnType<TeamRow>> = useMemo(
    () => [
      {
        title: 'name',
        dataIndex: 'name',
        key: 'name',
        render: (_: string, record: TeamRow, indx) => (
          <div className="flex w-full min-w-0 items-center justify-between gap-4">
            <div className="flex min-w-0 flex-1 items-start justify-start">
              <MemberAvatarCasual
                withEmail
                isOwner={isMember(record) && ownerId === record.userId}
                shape={record.role === 'ADMIN' ? 'square' : 'circle'}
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
              <CancelInvitation row={record} canManage={canManage} />
            </div>
          </div>
        ),
      },
    ],
    [ownerId, canManage]
  );

  // The server lists members admins first; the owner and the viewer go on top, invites last.
  const orderedUsers = useMemo<Array<TeamRow>>(
    () => [
      ...sortBy(members ?? [], [
        (member) => (member.userId === ownerId ? 0 : 1),
        (member) => (member.userId === data?.user.id ? 0 : 1),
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
