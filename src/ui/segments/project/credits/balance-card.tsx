import { WarningOutlined } from '@ant-design/icons';
import { RiArrowLeftRightLine, RiShoppingCart2Line } from '@remixicon/react';
import { useQuery } from '@tanstack/react-query';

import { getProjectBalance } from '@/api/workspace-manager/queries/project';
import { getVirtualLabBalance } from '@/api/workspace-manager/queries/virtual-lab';
import { PricingButton } from '@/features/credits';
import { useWorkspaceMembership } from '@/hooks/use-user-membership';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Button } from '@/ui/molecules/button';
import { Card, CardContent } from '@/ui/molecules/card';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';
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

  const { data: labBalance } = useQuery({
    queryKey: workspaceManagerKeys.labBalance(virtualLabId),
    queryFn: () => getVirtualLabBalance({ virtualLabId }),
    enabled: isAdmin,
  });
  const { data: projectBalance } = useQuery({
    queryKey: workspaceManagerKeys.projectBalance({ virtualLabId, projectId }),
    queryFn: () => getProjectBalance({ context: { virtualLabId, projectId } }),
  });
  const virtualLabBalance = labBalance?.balance ?? 0;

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
            <div className="text-xl font-bold">{projectBalance?.balance}</div>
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
