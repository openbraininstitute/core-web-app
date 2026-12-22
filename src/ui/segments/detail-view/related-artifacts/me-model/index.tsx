'use client';

import { ErrorBoundary } from '@sentry/nextjs';

import { type TViewVariant, ViewVariant } from '@/constants';
import EModelOverviewCard from '@/features/entities/me-model/detail-view/card-viewers/emodel-overview-card';
import MorphologyOverviewCard from '@/features/entities/me-model/detail-view/card-viewers/morphology-overview-card';
import SimulationResults from '@/features/entities/me-model/detail-view/simulation';
import { EmptyInline } from '@/ui/molecules/feedback-card';
import Tabs, { Tab } from '@/ui/molecules/tabbed-page';
import {
  detailViewLabelClass,
  detailViewValueClass,
} from '@/ui/segments/detail-view/variant-styles';
import { cn } from '@/utils/css-class';

import type { IMEModel } from '@/api/entitycore/types/entities/me-model';
import type { WorkspaceContext } from '@/types/common';

type Props = {
  memodel: IMEModel;
  context: WorkspaceContext;
  variant?: TViewVariant;
};

function CalibrationResult({ memodel, variant }: { memodel: IMEModel; variant: TViewVariant }) {
  const calibration = memodel.calibration_result;
  if (!calibration) {
    return <EmptyInline message="No calibration result available" variant={variant} />;
  }

  const details = [
    { label: 'Holding current', value: calibration.holding_current, unit: 'nA' },
    { label: 'Threshold current', value: calibration.threshold_current, unit: 'nA' },
    { label: 'Input resistance', value: calibration.rin, unit: 'MΩ' },
  ];

  return (
    <div className={cn('grid grid-cols-3 gap-4', detailViewValueClass(variant))}>
      {details.map((detail) => (
        <div key={detail.label}>
          <div className={detailViewLabelClass(variant)}>{detail.label}</div>
          <div>{detail.value != null ? `${detail.value} ${detail.unit}` : '-'}</div>
        </div>
      ))}
    </div>
  );
}

export function RelatedEntities({ memodel, context, variant = ViewVariant.Light }: Props) {
  return (
    <div className={cn({ 'mt-5': variant !== ViewVariant.Default })}>
      <Tabs defaultMessage="No related entities found" variant={variant}>
        <Tab label="Simulations">
          <SimulationResults modelId={memodel.id} context={context} variant={variant} />
        </Tab>
        <Tab label="E-model">
          <ErrorBoundary
            fallback={
              <EmptyInline message="Couldn't load the e-model of this ME-model" variant={variant} />
            }
          >
            <EModelOverviewCard mode="summary" data={memodel.emodel} variant={variant} />
          </ErrorBoundary>
        </Tab>
        <Tab label="Morphology">
          <ErrorBoundary
            fallback={
              <EmptyInline
                message="Couldn't load the morphology of this ME-model"
                variant={variant}
              />
            }
          >
            <MorphologyOverviewCard mode="summary" data={memodel.morphology} variant={variant} />
          </ErrorBoundary>
        </Tab>
        <Tab label="Calibration result">
          <CalibrationResult memodel={memodel} variant={variant} />
        </Tab>
      </Tabs>
    </div>
  );
}
