import { notFound } from 'next/navigation';
import { match, P } from 'ts-pattern';

import {
  ExtendedEntitiesTypeDict,
  type TExtendedEntitiesTypeDict,
} from '@/api/entitycore/types/extended-entity-type';
import { circuitTypes, getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import Analysis from '@/features/model-analysis/explorer/container';
import { EmptyInline } from '@/ui/molecules/feedback-card';
import IonChannelModelAnalysis from '@/ui/segments/detail-view/analysis/ion-channel-model';
import { detailViewVariantFromGroup } from '@/ui/segments/detail-view/variant-styles';
import Overview from '@/ui/segments/explore/circuit/elements/overview';

import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type { IonChannelModel } from '@/api/entitycore/types/entities/ion-channel';
import type { TRetrieveEntityOutput } from '@/entity-configuration/domain/requests';
import type { WorkspaceContext } from '@/types/common';

export default async function AnalysisSection({
  entity,
  extendedType,
  context,
}: {
  entity: TRetrieveEntityOutput;
  extendedType: TExtendedEntitiesTypeDict;
  context: WorkspaceContext;
}) {
  const entityType = getEntityByExtendedType({ type: extendedType });
  if (!entityType) notFound();

  const fieldVariant = detailViewVariantFromGroup(entityType.group);

  return (
    match(extendedType)
      .when(
        (type) => circuitTypes.includes(type),
        () => <Overview circuit={entity as ICircuit} variant={fieldVariant} />
      )
      .with(P.union(ExtendedEntitiesTypeDict.Memodel, ExtendedEntitiesTypeDict.Emodel), () => (
        <Analysis entity={entity} variant={fieldVariant} />
      ))
      .with(ExtendedEntitiesTypeDict.IonChannelModel, () => (
        <IonChannelModelAnalysis
          icm={entity as IonChannelModel}
          ctx={context}
          variant={fieldVariant}
        />
      ))
      // no analysis is produced for a morphology yet
      .with(ExtendedEntitiesTypeDict.SynthesizedCellMorphology, () => (
        <EmptyInline
          message={`No analysis available for this ${entityType.title.toLowerCase()}`}
          variant={fieldVariant}
        />
      ))
      .otherwise(() => notFound())
  );
}
