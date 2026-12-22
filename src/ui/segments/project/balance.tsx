import { WarningOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';

import { CoinsBoldIcon } from '@/components/icons/buttons';
import { config } from '@/config';
import { getProjectAccountBalance } from '@/services/virtual-lab/projects';
import { useIsProjectAccessGranted } from '@/ui/hooks/use-project-access';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { LinkPending } from '@/ui/molecules/link-pending';
import { Skeleton } from '@/ui/molecules/skeleton';
import { ToolbarTooltip } from '@/ui/segments/workspaces/toolbar-tooltip';
import { keyBuilder } from '@/ui/use-query-keys/workspace';

import type { ProjectBalance } from '@/types/accounting';

export function Wallet() {
  const { virtualLabId, projectId } = useWorkspace();
  const isAccessGranted = useIsProjectAccessGranted();
  const {
    data,
    isLoading: isFetching,
    isError,
    error,
  } = useQuery({
    queryKey: keyBuilder.wallet({ virtualLabId, projectId }),
    queryFn: () => getProjectAccountBalance({ virtualLabId, projectId }),
    select: (res: ProjectBalance) => res.balance,
    enabled: isAccessGranted,
  });
  const isLoading = isFetching || !isAccessGranted;

  return (
    <ToolbarTooltip label={isError ? error.message : 'Project Credits'}>
      <Link
        prefetch={isAccessGranted ? 'auto' : false}
        id="workspace-project-credits"
        href={`${config.ROOT_ROUTE}/${virtualLabId}/${projectId}/credits`}
        aria-disabled={isLoading || isError}
        className="group/credits text-neutral-4 hover:text-primary-9 focus-visible:text-primary-9 relative flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full border border-current bg-white px-[5.75px] text-[17px] font-bold transition-colors select-none has-[[data-pending]]:animate-pulse max-md:px-2.5 max-md:text-[15px]"
      >
        <LinkPending />
        {isError ? (
          <WarningOutlined className="text-[18px]" />
        ) : (
          <CoinsBoldIcon className="size-[18px] max-md:hidden" />
        )}
        <span className="sr-only">Project credits</span>
        <span className="grid grid-cols-[0fr] transition-[grid-template-columns] duration-200 ease-out group-hover/credits:grid-cols-[1fr] group-focus-visible/credits:grid-cols-[1fr] max-md:grid-cols-[1fr]">
          <span className="overflow-hidden whitespace-nowrap">
            <span className="md:pr-1 md:pl-1.5">
              {isLoading ? <Skeleton className="h-5 w-14 rounded-full" /> : data}
            </span>
          </span>
        </span>
      </Link>
    </ToolbarTooltip>
  );
}
