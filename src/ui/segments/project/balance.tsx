import { WarningOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { match, P } from 'ts-pattern';

import { getProjectBalance } from '@/api/workspace-manager/queries/project';
import { CoinsIcon } from '@/components/icons/buttons';
import { config } from '@/config';
import { useDefaultBreakpoint } from '@/ui/hooks/create-break-point';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Badge } from '@/ui/molecules/badge';
import { Skeleton } from '@/ui/molecules/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

export function Wallet() {
  const breakpoint = useDefaultBreakpoint();
  const { virtualLabId, projectId } = useWorkspace();
  const { data, isLoading, isError, isSuccess, error } = useQuery({
    queryKey: workspaceManagerKeys.projectBalance({ virtualLabId, projectId }),
    queryFn: () => getProjectBalance({ context: { virtualLabId, projectId } }),
    select: (res) => res.balance,
  });

  const content = match({
    isError,
    isLoading,
    isSuccess,
    data,
    error,
  })
    .with(
      P.when((s) => s.isLoading),
      () => <Skeleton className="h-5 w-14 rounded-full" />
    )
    .with({ isError: true, error: P.select() }, (err) => (
      <Tooltip>
        <TooltipTrigger asChild>
          <WarningOutlined />
        </TooltipTrigger>
        <TooltipContent side="bottom" showArrow={false} className="max-w-48 text-wrap">
          {err?.message}
        </TooltipContent>
      </Tooltip>
    ))
    .with({ isSuccess: true, data: P.select() }, (balance) => <>{balance}</>)
    .otherwise(() => null);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          asChild
          rounded
          id="workspace-project-credits"
          className="min-w-16 font-bold bg-background select-none hover:shadow-sm hover:bg-background"
          variant="outline"
          size={breakpoint === 'xl' ? 'lg' : 'md'}
          aria-disabled={isLoading || isError}
        >
          <Link
            prefetch
            href={`${config.ROOT_ROUTE}/${virtualLabId}/${projectId}/credits`}
            className="inline-block"
          >
            <CoinsIcon />
            <div className="ml-2">{content}</div>
          </Link>
        </Badge>
      </TooltipTrigger>
      <TooltipContent
        avoidCollisions
        side="bottom"
        sideOffset={1}
        collisionPadding={{ bottom: 20 }}
        className="text-primary-8 max-w-[200px] bg-white text-base text-balance shadow-lg"
        arrowClassName="bg-white"
      >
        <div className="font-bold">Project Credits</div>
        <p className="hyphens-auto">Credits transferred to this project from the virtual lab.</p>
      </TooltipContent>
    </Tooltip>
  );
}
