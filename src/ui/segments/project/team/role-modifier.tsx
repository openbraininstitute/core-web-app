'use client';

import { DeleteOutlined, LoadingOutlined } from '@ant-design/icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button as AntdButton, Popconfirm, Select } from 'antd';
import { find, get } from 'es-toolkit/compat';
import { useSession } from 'next-auth/react';
import { useState } from 'react';

import { errorMessage } from '@/api/workspace-manager/errors';
import { cancelInvite } from '@/api/workspace-manager/queries/invite';
import {
  changeProjectMemberRole,
  removeProjectMember,
} from '@/api/workspace-manager/queries/project';
import { Role } from '@/api/workspace-manager/types/schema';
import { useAppNotification } from '@/components/notification';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Button } from '@/ui/molecules/button';
import { isMember, rowKey, rowName } from '@/ui/segments/project/team/helpers';
import {
  canChangeProjectMemberRole,
  canManagePendingProjectInviteWithoutMemberId,
} from '@/ui/segments/project/team/role-changer';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';
import { cn } from '@/utils/css-class';

import type { TRole } from '@/api/workspace-manager/types/schema';
import type { TTeamRow } from '@/ui/segments/project/team/helpers';

export const roleOptions: { value: TRole; label: string }[] = [
  { value: Role.Admin, label: 'Administrator' },
  { value: Role.Member, label: 'Member' },
];

type RoleModifierProps = {
  row: TTeamRow;
  virtualLabOwnerId?: string | null;
  virtualLabAdmins?: Array<string> | null;
  projectAdmins?: Array<string> | null;
};

function ReadOnlyRoleLabel({ role }: { role: TRole }) {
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
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const { virtualLabId, projectId } = useWorkspace();
  const context = { virtualLabId, projectId };
  const { error: notifyError, success: notifySuccess } = useAppNotification();
  const [role, updateRole] = useState(row.role);

  const rules = { viewerId: session?.user.id, virtualLabOwnerId, virtualLabAdmins, projectAdmins };
  const inviteeId = isMember(row) ? null : row.inviteeUserId;

  const canModifyAcceptedMember =
    isMember(row) && canChangeProjectMemberRole({ ...rules, targetUserId: row.userId });

  const canCancelPendingInvite =
    !isMember(row) &&
    (inviteeId
      ? canChangeProjectMemberRole({ ...rules, targetUserId: inviteeId })
      : canManagePendingProjectInviteWithoutMemberId(rules));

  const cancelInviteMutation = useMutation({
    mutationFn: () => cancelInvite({ inviteId: rowKey(row) }),
    onError: (error) => {
      notifyError({
        message: errorMessage(error),
        placement: 'topRight',
        key: 'user-cancel-invite',
      });
    },
    async onSuccess() {
      notifySuccess({
        message: (
          <div className="text-primary-9">
            Invite for <strong> {row.email}</strong> cancelled successfully
          </div>
        ),
        placement: 'topRight',
        key: 'user-cancel-invite',
      });
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({
        queryKey: workspaceManagerKeys.projectInvites(context),
      });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: (_role: TRole) =>
      changeProjectMemberRole({ context, userId: rowKey(row), body: { role: _role } }),
    onError(error) {
      notifyError({
        message: errorMessage(error),
        placement: 'topRight',
        key: 'user-role-update',
      });
      updateRole(row.role);
    },
    async onSuccess(_, variables) {
      notifySuccess({
        message: `User "${rowName(row)}" role updated to ${get(find(roleOptions, { value: variables }), 'label')} successfully`,
        placement: 'topRight',
        key: 'user-role-update',
      });
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({
        queryKey: workspaceManagerKeys.projectMembers(context),
      });
    },
  });

  const removeItemMutation = useMutation({
    mutationFn: () => removeProjectMember({ context, userId: rowKey(row) }),
    onError: (error) => {
      notifyError({
        message: errorMessage(error),
        placement: 'topRight',
        key: 'user-remove-from-project',
      });
    },
    async onSuccess() {
      notifySuccess({
        message: `User "${rowName(row)}" removed from project successfully`,
        placement: 'topRight',
        key: 'user-remove-from-project',
      });
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: workspaceManagerKeys.project(context) });
    },
  });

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
          disabled={cancelInviteMutation.isPending}
          onClick={() => cancelInviteMutation.mutateAsync()}
        >
          Cancel invitation
          {cancelInviteMutation.isPending && <LoadingOutlined spin className="ml-2" />}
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
            onChange={(value) => {
              updateRole(value);
              updateRoleMutation.mutateAsync(value);
            }}
            value={role}
            size="large"
            options={roleOptions}
            classNames={{ popup: { root: 'rounded-none!' } }}
            disabled={updateRoleMutation.isPending}
            loading={updateRoleMutation.isPending}
          />
          <Popconfirm
            placement="bottomLeft"
            title="Remove member"
            description="Are you sure to remove this member from the project ?"
            onConfirm={() => removeItemMutation.mutateAsync()}
            okText="Yes"
            cancelText="No"
            disabled={removeItemMutation.isPending}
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
              disabled={removeItemMutation.isPending}
              loading={removeItemMutation.isPending}
            />
          </Popconfirm>
        </div>
      </div>
    </div>
  );
}
