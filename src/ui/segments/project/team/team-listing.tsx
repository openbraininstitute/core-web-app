'use client';

import { PlusOutlined } from '@ant-design/icons';
import { List } from 'antd';
import { sortBy } from 'es-toolkit/compat';
import { useSession } from 'next-auth/react';
import { useMemo } from 'react';

import { Role } from '@/api/workspace-manager/types/schema';
import { MemberAvatarCasual } from '@/components/VirtualLab/create-entity-flows/common/member-avatar';
import { Badge } from '@/ui/molecules/badge';
import { Button } from '@/ui/molecules/button';
import { isMember, rowKey, rowName } from '@/ui/segments/project/team/helpers';
import { RoleModifier } from '@/ui/segments/project/team/role-modifier';
import { extractInitials } from '@/util/slugify';
import { cn } from '@/utils/css-class';

import type { TInvite, TMember } from '@/api/workspace-manager/types/schema';
import type { TTeamRow } from '@/ui/segments/project/team/helpers';

export function ListingMembers({
  onAddMemberClick,
  projectOwnerId: ownerId,
  virtualLabOwnerId,
  members,
  invites,
  labMembers,
}: {
  onAddMemberClick: () => void;
  projectOwnerId: string;
  virtualLabOwnerId: string;
  members: TMember[];
  invites: TInvite[];
  labMembers: TMember[];
}) {
  const { data } = useSession();

  const projectAdmins = members.filter((m) => m.role === Role.Admin).map((m) => m.userId);
  const virtualLabAdmins = labMembers.filter((m) => m.role === Role.Admin).map((m) => m.userId);
  const total = members.length + invites.length;

  const orderedUsers = useMemo<TTeamRow[]>(
    () => [
      ...sortBy(members, [
        (member) => (member.userId === ownerId ? 0 : 1),
        (member) => (member.userId === data?.user.id ? 0 : 1),
        (member) => (member.role === Role.Admin ? 0 : 1),
      ]),
      ...invites,
    ],
    [members, invites, ownerId, data?.user.id]
  );

  return (
    <div className="animate-fade-in flex h-full w-full flex-col pr-4 pl-8">
      <div className="flex w-full items-center justify-between px-3">
        <div className="flex h-8 justify-center gap-2">
          <span className="text-primary-9 text-lg font-bold capitalize">members</span>

          {total > 0 && (
            <Badge variant="outline" className="text-neutral-4 py-1 text-lg font-bold">
              {total}
            </Badge>
          )}
        </div>
        <div className="mt-auto flex flex-shrink-0 items-center justify-end">
          <Button
            rounded
            borderless
            key="add-member"
            data-testid="add-member-btn"
            type="button"
            variant="success"
            size="md"
            className="px-6 md:h-10 lg:h-12"
            onClick={onAddMemberClick}
          >
            <div className="flex items-center justify-between gap-12 font-bold">
              <span>Add member</span>
              <PlusOutlined className="ml-auto text-sm text-current" />
            </div>
          </Button>
        </div>
      </div>
      {/* a member row is an avatar block + a role control, not tabular data — a list, not a grid */}
      <div className="secondary-scrollbar h-full grow overflow-y-auto py-5 pr-3">
        <List
          split={false}
          dataSource={orderedUsers}
          rowKey={rowKey}
          className="h-full w-full"
          renderItem={(record, index) => (
            <List.Item
              key={rowKey(record)}
              className={cn(
                'border-none! px-0! py-3!',
                'transition-colors duration-300 hover:bg-gray-200'
              )}
            >
              <div className="flex w-full items-center justify-between gap-4">
                <div className="flex w-max items-center justify-center">
                  <MemberAvatarCasual
                    withEmail
                    isOwner={
                      isMember(record) &&
                      (ownerId === record.userId || virtualLabAdmins.includes(record.userId))
                    }
                    shape={record.role === Role.Admin ? 'square' : 'circle'}
                    key={`project-avatar-${rowKey(record)}`}
                    index={index}
                    size="small"
                    layout="horizontal"
                    id={rowKey(record)}
                    email={record.email ?? ''}
                    role={record.role}
                    pending={!isMember(record)}
                    name={rowName(record)}
                    initials={extractInitials(rowName(record))}
                    cls={{
                      text: cn(
                        'text-white  wrap-text',
                        isMember(record) ? 'font-bold' : 'font-light'
                      ),
                      pending: cn(
                        '[&_.avatar-email]:text-primary-9!',
                        '[&_.avatar-role]:text-primary-8!',
                        '[&_.avatar-icon]:text-primary-9!'
                      ),
                    }}
                    pendingIcon={{
                      envelop: '#d9d9d9',
                      halfCircle: '#002766',
                    }}
                  />
                </div>
                <div className="flex shrink-0 items-center justify-end">
                  <RoleModifier
                    virtualLabOwnerId={virtualLabOwnerId}
                    virtualLabAdmins={virtualLabAdmins}
                    projectAdmins={projectAdmins}
                    row={record}
                  />
                </div>
              </div>
            </List.Item>
          )}
        />
      </div>
    </div>
  );
}
