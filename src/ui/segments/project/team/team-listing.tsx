'use client';

import { PlusOutlined } from '@ant-design/icons';
import { List } from 'antd';
import { sortBy } from 'es-toolkit/compat';
import { useSession } from 'next-auth/react';
import { useMemo } from 'react';

import { getFragmentData } from '@/api/workspace-manager/gql';
import { TeamInviteFragmentDoc, TeamMemberFragmentDoc } from '@/api/workspace-manager/gql/graphql';
import { MemberAvatarCasual } from '@/components/VirtualLab/create-entity-flows/common/member-avatar';
import { Badge } from '@/ui/molecules/badge';
import { Button } from '@/ui/molecules/button';
import { RoleModifier } from '@/ui/segments/project/team/role-modifier';
import { isMember, rowKey, rowName, type TeamRow } from '@/ui/segments/project/team/team-row';
import { extractInitials } from '@/util/slugify';
import { cn } from '@/utils/css-class';

import type { ProjectTeamQuery } from '@/api/workspace-manager/gql/graphql';

export function ListingMembers({
  onAddMemberClick,
  team,
}: {
  onAddMemberClick: () => void;
  team: ProjectTeamQuery;
}) {
  const { data } = useSession();
  const { project, virtualLab } = team;
  const ownerId = project?.ownerId;
  const virtualLabOwnerId = virtualLab?.ownerId;
  const members = getFragmentData(TeamMemberFragmentDoc, project?.members.items ?? []);
  const invites = getFragmentData(TeamInviteFragmentDoc, project?.invites.items ?? []);

  // Admin ids for the role rules come from the members already loaded: no extra request.
  const projectAdmins = members.filter((m) => m.role === 'ADMIN').map((m) => m.userId);
  const virtualLabAdmins = getFragmentData(TeamMemberFragmentDoc, virtualLab?.members.items ?? [])
    .filter((m) => m.role === 'ADMIN')
    .map((m) => m.userId);

  // The badge counts the loaded rows rather than selecting `memberCount` (two more Keycloak
  // reads): a team is tens of people, so one page of 100 holds it; "+" if it ever does not.
  const total = members.length + invites.length;
  const more = project?.members.pageInfo.hasNextPage || project?.invites.pageInfo.hasNextPage;

  // The server lists members admins first; the owner and the viewer go on top, invites last.
  const orderedUsers = useMemo<Array<TeamRow>>(
    () => [
      ...sortBy(members, [
        (member) => (member.userId === ownerId ? 0 : 1),
        (member) => (member.userId === data?.user.id ? 0 : 1),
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
              {more && '+'}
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
                    shape={record.role === 'ADMIN' ? 'square' : 'circle'}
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
