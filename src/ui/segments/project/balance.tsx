import { WarningOutlined } from '@ant-design/icons';
import { skipToken, useQuery } from '@apollo/client/react';
import Link from 'next/link';
import { match, P } from 'ts-pattern';

import { errorMessage } from '@/api/workspace-manager/errors';
import { ProjectBalanceDocument } from '@/api/workspace-manager/gql/graphql';
import { CoinsIcon } from '@/components/icons/buttons';
import { config } from '@/config';
import { useDefaultBreakpoint } from '@/ui/hooks/create-break-point';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Badge } from '@/ui/molecules/badge';
import { Skeleton } from '@/ui/molecules/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';

export function Wallet() {
  const breakpoint = useDefaultBreakpoint();
  const { virtualLabId, projectId } = useWorkspace();
  // errorPolicy "all": a balance nulled by an accounting timeout shows as unknown, not zero
  const {
    data: result,
    loading: isLoading,
    error,
  } = useQuery(
    ProjectBalanceDocument,
    projectId ? { variables: { projectUuid: projectId }, errorPolicy: 'all' } : skipToken
  );
  const data = result?.project?.balance?.balance;
  const isError = !!error || (!isLoading && !!result && data == null);
  const isSuccess = !isLoading && data != null;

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
          {err ? errorMessage(err) : 'Credits are unknown right now. Please try again later.'}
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
