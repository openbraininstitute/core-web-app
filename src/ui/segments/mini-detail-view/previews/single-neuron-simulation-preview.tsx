import { Image } from 'antd';

import { hasAssets } from '@/api/entitycore/guards';
import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { DETAIL_PREVIEW_DPI } from '@/api/thumbnail-svc';
import { EmptyPreview, renderPreview } from '@/entity-configuration/definitions/renderer';
import { cn } from '@/utils/css-class';

import type {
  ISingleNeuronSimulation,
  ISingleNeuronSynaptomeSimulation,
} from '@/api/entitycore/types';

export function SingleNeuronSimulationPreview({
  record,
}: {
  record: ISingleNeuronSimulation | ISingleNeuronSynaptomeSimulation;
}) {
  if (
    !hasAssets(record) ||
    (record.type !== EntityTypeDict.SingleNeuronSynaptomeSimulation &&
      record.type !== EntityTypeDict.SingleNeuronSimulation)
  )
    return EmptyPreview;

  const stimulation = renderPreview(
    record,
    undefined,
    undefined,
    cn('rounded-md h-auto relative w-full! bg-white '),
    'w-full! h-[200px]! flex!',
    true,
    (src) => (
      <Image
        src={src}
        alt={`${record.name} stimulation`}
        rootClassName="w-full h-full"
        className="h-full! w-full! rounded-md object-contain"
      />
    ),
    'simulation',
    undefined,
    DETAIL_PREVIEW_DPI
  );
  const stimulus = renderPreview(
    record,
    undefined,
    undefined,
    cn('rounded-md h-auto relative w-full! bg-white '),
    'w-full! h-[200px]! flex!',
    true,
    (src) => (
      <Image
        src={src}
        alt={`${record.name} stimulation`}
        rootClassName="w-full h-full"
        className="h-full! w-full! rounded-md object-contain"
      />
    ),
    'stimulus',
    undefined,
    DETAIL_PREVIEW_DPI
  );

  return (
    <div className="flex items-center justify-between gap-2">
      {stimulation}
      {stimulus}
    </div>
  );
}
