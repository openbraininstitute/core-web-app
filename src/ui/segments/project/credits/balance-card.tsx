import { WarningOutlined } from '@ant-design/icons';
import { skipToken, useQuery } from '@apollo/client/react';
import { RiArrowLeftRightLine, RiShoppingCart2Line } from '@remixicon/react';

import {
  ProjectBalanceDocument,
  VirtualLabBalanceDocument,
} from '@/api/workspace-manager/gql/graphql';
import { PricingButton } from '@/features/credits';
import { useWorkspaceMembership } from '@/hooks/use-user-membership';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Button } from '@/ui/molecules/button';
import { Card, CardContent } from '@/ui/molecules/card';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';
import { cn } from '@/utils/css-class';

type Props = {
  onTransferCredits?: () => void;
  onBuyCredits?: () => void;
};

export function BalanceCard({ onTransferCredits, onBuyCredits }: Props) {
  const { virtualLabId, projectId } = useWorkspace();

  const { isVirtualLabAdmin: isAdmin } = useWorkspaceMembership({
    virtualLabId,
    projectId,
  });
  // errorPolicy "all": a balance nulled by an accounting timeout shows as unknown ("—")
  const { data: lab, loading: labLoading } = useQuery(
    VirtualLabBalanceDocument,
    isAdmin ? { variables: { virtualLabUuid: virtualLabId }, errorPolicy: 'all' } : skipToken
  );
  const { data: project, loading: projectLoading } = useQuery(ProjectBalanceDocument, {
    variables: { projectUuid: projectId },
    errorPolicy: 'all',
  });
  const virtualLabBalance = labLoading ? null : (lab?.virtualLab?.balance?.balance ?? '—');
  const projectBalance = projectLoading ? null : (project?.project?.balance?.balance ?? '—');

  return (
    <Card shadowless>
      <CardContent className="flex items-center justify-between">
        <div className="flex items-center justify-center gap-10">
          {isAdmin && (
            <div
              className="text-primary-9 flex flex-col gap-1.5"
              data-testid="virtual-lab-credits-balance"
            >
              <div className="font-light">Virtual lab credits</div>
              <div className="text-xl font-bold">{virtualLabBalance}</div>
            </div>
          )}
          <div
            className="text-primary-9 flex flex-col gap-1.5"
            data-testid="project-credits-balance"
          >
            <div className="font-light">Project credits</div>
            <div className="text-xl font-bold">{projectBalance}</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <PricingButton />

          <Button
            rounded
            borderless
            className="text-primary-9 hover:bg-primary-8 not-disabled:shadow-2xl hover:border-white hover:text-white"
            size="md"
            variant="outline"
            onClick={onBuyCredits}
            data-testid="buy-credits-btn"
          >
            Buy credits
            <RiShoppingCart2Line className="size-4" />
          </Button>

          <Tooltip open={isAdmin ? false : undefined}>
            <TooltipTrigger asChild>
              <span className={cn({ 'cursor-not-allowed': !isAdmin })}>
                <Button
                  rounded
                  borderless
                  className="text-primary-9 hover:bg-primary-8 not-disabled:shadow-2xl hover:border-white hover:text-white disabled:text-gray-500"
                  size="md"
                  variant="outline"
                  onClick={onTransferCredits}
                  data-testid="transfer-credits-button"
                  disabled={!isAdmin}
                >
                  Transfer credits
                  <RiArrowLeftRightLine className="size-4" />
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent
              avoidCollisions
              side="left"
              sideOffset={1}
              collisionPadding={{ bottom: 20 }}
              className="text-primary-8 max-w-[200px] bg-white text-base text-balance shadow-lg"
              arrowClassName="bg-white"
            >
              <WarningOutlined /> Only available to Virtual Lab admins
            </TooltipContent>
          </Tooltip>
        </div>
      </CardContent>
    </Card>
  );
}

export default BalanceCard;
