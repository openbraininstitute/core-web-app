'use client';

import { DeleteOutlined, LoadingOutlined } from '@ant-design/icons';
import { useMutation } from '@apollo/client/react';
import { Button as AntdButton, Popconfirm, Select } from 'antd';
import { find, get } from 'es-toolkit/compat';
import { useSession } from 'next-auth/react';

import { errorMessage, unwrapPayload } from '@/api/workspace-manager/errors';
import {
  TeamCancelInviteDocument,
  TeamChangeMemberRoleDocument,
  TeamRemoveMemberDocument,
} from '@/api/workspace-manager/gql/graphql';
import { useAppNotification } from '@/components/notification';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Button } from '@/ui/molecules/button';
import {
  canChangeProjectMemberRole,
  canManagePendingProjectInviteWithoutMemberId,
} from '@/ui/segments/project/team/role-changer';
import {
  editMembers,
  isMember,
  rowKey,
  rowName,
  type TeamRow,
} from '@/ui/segments/project/team/team-row';
import { cn } from '@/utils/css-class';

import type { Role } from '@/api/workspace-manager/gql/graphql';

export const roleOptions: { value: Role; label: string }[] = [
  { value: 'ADMIN', label: 'Administrator' },
  { value: 'MEMBER', label: 'Member' },
];

const NO_ERRORS = { errors: [] };

type RoleModifierProps = {
  row: TeamRow;
  virtualLabOwnerId?: string | null;
  virtualLabAdmins?: Array<string> | null;
  projectAdmins?: Array<string> | null;
};

function ReadOnlyRoleLabel({ role }: { role: Role }) {
  return (
    <div className="flex w-full flex-col items-center justify-end pr-3 text-right">
      <div className="hover:text-primary-2! text-primary-9 w-max! self-end font-bold">
        {get(find(roleOptions, { value: role }), 'label', 'admin')}
      </div>
    </div>
  );
}

export function RoleModifier({
  row,
  virtualLabOwnerId,
  virtualLabAdmins,
  projectAdmins,
}: RoleModifierProps) {
  const { data: session } = useSession();
  const { virtualLabId, projectId } = useWorkspace();
  const { error: notifyError, success: notifySuccess } = useAppNotification();

  const sessionUserId = session?.user.id;
  const rules = { viewerId: sessionUserId, virtualLabOwnerId, virtualLabAdmins, projectAdmins };
  const targetUserId = isMember(row) ? row.userId : row.inviteeUserId;

  const canModifyAcceptedMember =
    isMember(row) && canChangeProjectMemberRole({ ...rules, targetUserId: row.userId });

  const canCancelPendingInvite =
    !isMember(row) &&
    (targetUserId
      ? canChangeProjectMemberRole({ ...rules, targetUserId })
      : canManagePendingProjectInviteWithoutMemberId(rules));

  const projectRef = { __typename: 'Project', uuid: projectId } as const;

  // Optimistic: the row goes at once and comes back if the server refuses.
  const [cancelInvite, cancelState] = useMutation(TeamCancelInviteDocument, {
    optimisticResponse: {
      cancelInvite: { __typename: 'CancelInvitePayload', invite: null, ...NO_ERRORS },
    },
    update(cache, { data }) {
      if (data?.cancelInvite.errors.length) return;
      cache.evict({ id: cache.identify({ __typename: 'Invite', uuid: rowKey(row) }) });
      cache.gc();
    },
  });

  // Optimistic: `Member` is not normalized, so the role is set in the project's `members` page.
  const [changeRole, changeRoleState] = useMutation(TeamChangeMemberRoleDocument, {
    update(cache, { data }, { variables }) {
      if (!variables || data?.changeMemberRole.errors.length) return;
      const { userId, role } = variables.input;
      cache.modify({
        id: cache.identify(projectRef),
        fields: { members: editMembers(userId, { role }) },
      });
    },
  });

  const [removeMember, removeState] = useMutation(TeamRemoveMemberDocument, {
    optimisticResponse: {
      removeMember: { __typename: 'RemoveMemberPayload', removed: true, ...NO_ERRORS },
    },
    update(cache, { data }, { variables }) {
      if (!variables || !data?.removeMember.removed) return;
      const id = cache.identify(projectRef);
      cache.modify({
        id,
        fields: { members: editMembers(variables.input.userId, { remove: true }) },
      });
      cache.evict({ id, fieldName: 'memberCount' }); // screens that show the count read it again
      cache.gc();
    },
  });

  const onCancelInvite = async () => {
    try {
      const { data } = await cancelInvite({ variables: { input: { inviteUuid: rowKey(row) } } });
      unwrapPayload(data?.cancelInvite);
      notifySuccess({
        message: (
          <div className="text-primary-9">
            Invite for <strong> {row.email}</strong> cancelled successfully
          </div>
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

  const onChangeRole = async (role: Role) => {
    if (!isMember(row)) return;
    try {
      const { data } = await changeRole({
        variables: {
          input: { virtualLabUuid: virtualLabId, projectUuid: projectId, userId: row.userId, role },
        },
        optimisticResponse: {
          changeMemberRole: { __typename: 'ChangeMemberRolePayload', member: null, ...NO_ERRORS },
        },
      });
      unwrapPayload(data?.changeMemberRole);
      notifySuccess({
        message: `User "${rowName(row)}" role updated to ${get(find(roleOptions, { value: role }), 'label')} successfully`,
        placement: 'topRight',
        key: 'user-role-update',
      });
    } catch (error) {
      // OWNER_ROLE_LOCKED, LAST_ADMIN, SELF_ROLE_CHANGE come back as payload errors with the
      // server's own wording; the optimistic role is rolled back by Apollo.
      notifyError({ message: errorMessage(error), placement: 'topRight', key: 'user-role-update' });
    }
  };

  const onRemove = async () => {
    if (!isMember(row)) return;
    try {
      const { data } = await removeMember({
        variables: {
          input: { virtualLabUuid: virtualLabId, projectUuid: projectId, userId: row.userId },
        },
      });
      unwrapPayload(data?.removeMember);
      notifySuccess({
        message: `User "${rowName(row)}" removed from project successfully`,
        placement: 'topRight',
        key: 'user-remove-from-project',
      });
    } catch (error) {
      notifyError({
        message: errorMessage(error),
        placement: 'topRight',
        key: 'user-remove-from-project',
      });
    }
  };

  if (!isMember(row)) {
    if (!canCancelPendingInvite) {
      return <ReadOnlyRoleLabel role={row.role} />;
    }

    return (
      <div className="flex w-full flex-col items-center justify-end text-right">
        <Button
          data-testid="cancel-invite-btn"
          key="cancel-invite"
          type="button"
          size="md"
          variant="outline"
          className="w-max! self-end rounded-none"
          disabled={cancelState.loading}
          onClick={onCancelInvite}
        >
          Cancel invitation
          {cancelState.loading && <LoadingOutlined spin className="ml-2" />}
        </Button>
      </div>
    );
  }

  if (!canModifyAcceptedMember) {
    return <ReadOnlyRoleLabel role={row.role} />;
  }

  return (
    <div className="ml-auto text-right text-base text-white">
      <div className="ml-auto flex w-full flex-col items-end justify-end text-right text-base text-white">
        <div className="flex w-max flex-row items-center justify-center gap-2">
          <Select
            data-testid="role-select"
            className={cn(
              'focus:border-primary-8 w-full bg-transparent shadow-none ring-0 focus:border-2',
              '[&_.ant-select-selector]:!rounded-none [&_.ant-select-selector]:!bg-transparent',
              '[&_.ant-select-selector]:!border-primary-7 [&_.ant-select-selector]:!border',
              '[&_.ant-select-selection-item]:!text-primary-8 [&_.ant-select-selection-item]:!font-bold',
              '[&_.ant-select-arrow]:!text-primary-8 min-w-[140px] [&_.ant-select-selection-item]:!text-left'
            )}
            onChange={onChangeRole}
            value={row.role}
            size="large"
            options={roleOptions}
            classNames={{ popup: { root: 'rounded-none!' } }}
            disabled={changeRoleState.loading}
            loading={changeRoleState.loading}
          />
          <Popconfirm
            placement="bottomLeft"
            title="Remove member"
            description="Are you sure to remove this member from the project ?"
            onConfirm={onRemove}
            okText="Yes"
            cancelText="No"
            disabled={removeState.loading}
            classNames={{
              root: cn(
                '[&_.ant-popover-inner]:bg-primary-9! [&_.ant-popover-inner]:text-white! ',
                '[&_.ant-popover-inner]:rounded-none! [&_.ant-popconfirm-description]:text-white!',
                '[&_.ant-popconfirm-title]:text-white!',
                '[&_.ant-popconfirm-buttons>button]:rounded-none! [&_.ant-popconfirm-buttons>button]:px-5!',
                '[&_.ant-popover-arrow]:after:bg-primary-9!'
              ),
            }}
          >
            <AntdButton
              className="bg-primary-9 hover:text-destructive! h-12 w-14! rounded-none hover:bg-white!"
              type="primary"
              variant="outlined"
              size="large"
              icon={<DeleteOutlined className="text-lg" />}
              disabled={removeState.loading}
              loading={removeState.loading}
            />
          </Popconfirm>
        </div>
      </div>
    </div>
  );
}
