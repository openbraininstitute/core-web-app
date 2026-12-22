'use client';

import { LoadingOutlined } from '@ant-design/icons';
import { Spin } from 'antd';
import { useParams } from 'next/navigation';

import { type TViewVariant, ViewVariant } from '@/constants';
import { getEntityByCoreType } from '@/entity-configuration/domain/helpers';
import { useAnalysis } from '@/features/model-analysis/explorer/use-analysis';
import { useInputResistance } from '@/features/model-analysis/explorer/use-input-resistance';
import { ViewerContainer } from '@/features/model-analysis/viewer/container/container';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { EmptyInline } from '@/ui/molecules/feedback-card';
import { detailViewValueClass } from '@/ui/segments/detail-view/variant-styles';
import { cn } from '@/utils/css-class';

import type { TRetrieveEntityOutput } from '@/entity-configuration/domain/requests';

export default function Analysis({
  entity,
  variant = ViewVariant.Light,
}: {
  entity: TRetrieveEntityOutput;
  variant?: TViewVariant;
}) {
  const workspace = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const { data, error, isLoading } = useAnalysis({ workspace, id });
  const { data: rin, isLoading: loadingRin } = useInputResistance({ entity });
  const entityConfig = getEntityByCoreType({ type: entity.type });

  if (isLoading || loadingRin) {
    return (
      <div className="flex h-full min-h-64 w-full flex-col items-center justify-center gap-3">
        <Spin indicator={<LoadingOutlined />} size="large" />
        <h2 className={cn('font-light', detailViewValueClass(variant))}>Loading analysis...</h2>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center text-xl font-bold text-red-500">
        Error loading {entityConfig?.title} analysis
      </div>
    );
  }

  if (data?.data.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <EmptyInline
          message="No analysis available"
          detail="It looks like you haven’t run any analysis yet. To view your analysis here, please start a new analysis. Once completed, the results will appear on this page for further review and analysis."
          variant={variant}
        />
      </div>
    );
  }

  return (
    <ViewerContainer
      entity={entity}
      rin={rin ?? undefined}
      validationResults={data?.data ?? []}
      variant={variant}
    />
  );
}
