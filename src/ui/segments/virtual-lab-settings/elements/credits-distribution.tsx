'use client';

import { LoadingOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { getProjectBalance } from '@/api/workspace-manager/queries/project';
import { getVirtualLabProjects } from '@/api/workspace-manager/queries/virtual-lab';
import { useWorkspaceMembership } from '@/hooks/use-user-membership';
import { EmptyMinimal, ErrorMinimal } from '@/ui/molecules/feedback-card';
import { ListPagination } from '@/ui/molecules/list-pagination';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';
import { cn } from '@/utils/css-class';

import type { WorkspaceContext } from '@/types/common';

const PAGE_SIZE = 7;

function formatCreditsDisplay(balance: string | undefined) {
  if (balance === undefined) return '—';
  const n = Number(balance);
  return Number.isFinite(n) ? n.toLocaleString() : balance;
}

function ProjectCreditsCard({ name, context }: { name: string; context: WorkspaceContext }) {
  const { data } = useQuery({
    queryKey: workspaceManagerKeys.projectBalance(context),
    queryFn: () => getProjectBalance({ context }),
  });
  const balance = data?.balance;

  return (
    <article
      className={cn(
        'rounded-2xl border border-gray-100 bg-white px-4 py-4',
        'text-primary-9',
        'hover:bg-gray-50'
      )}
    >
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 content-start items-start">
        <div className="min-w-0">
          <p className="text-gray-500 text-xs font-medium">Project</p>
          <p className="text-primary-9 line-clamp-3 text-sm font-bold" title={name}>
            {name}
          </p>
        </div>
        <div className="flex flex-col items-end justify-start">
          <p className="text-gray-500 text-xs font-medium">Credits</p>
          <p className="text-primary-9 text-sm font-bold tabular-nums">
            {formatCreditsDisplay(balance)}
          </p>
        </div>
      </div>
    </article>
  );
}

type Props = {
  virtualLabId: string;
};

export function CreditsDistribution({ virtualLabId }: Props) {
  const { isVirtualLabAdmin: isAdmin } = useWorkspaceMembership({ virtualLabId });
  const [page, setPage] = useState(1);

  const pageParams = { offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE };
  const { data: projectsResponse, isLoading } = useQuery({
    queryKey: workspaceManagerKeys.labProjects(virtualLabId, pageParams),
    queryFn: () => getVirtualLabProjects({ virtualLabId, ...pageParams }),
    enabled: isAdmin,
  });

  const list = projectsResponse?.items ?? [];
  const totalItems = projectsResponse?.totalCount ?? 0;

  if (!isAdmin) {
    return (
      <ErrorMinimal
        tag="Access Denied"
        title="You are not authorized to view this section"
        description="You are not authorized to view this section. You may need additional access to view this content. Please contact the virtual lab administrator for help."
        classNames={{
          container: 'border border-gray-100 rounded-2xl',
        }}
      />
    );
  }

  return (
    <div
      id="credit-distribution-list"
      data-testid="credit-distribution-list"
      className="flex min-h-0 w-full flex-1 flex-col"
    >
      <div
        className={cn(
          'secondary-scrollbar flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden pr-1'
        )}
      >
        {isLoading ? (
          <div className="text-primary-9 flex min-h-32 flex-1 items-center justify-center rounded-2xl bg-white">
            <LoadingOutlined spin className="text-2xl" />
          </div>
        ) : list.length === 0 ? (
          <EmptyMinimal
            title="No projects yet"
            description="There are no projects in this virtual lab to show credit balances for."
            classNames={{
              container: 'border border-gray-100 rounded-2xl',
            }}
          />
        ) : (
          list.map((item) => (
            <ProjectCreditsCard
              key={item.uuid}
              name={item.name}
              context={{ virtualLabId, projectId: item.uuid }}
            />
          ))
        )}
      </div>
      <ListPagination current={page} pageSize={PAGE_SIZE} total={totalItems} onChange={setPage} />
    </div>
  );
}
