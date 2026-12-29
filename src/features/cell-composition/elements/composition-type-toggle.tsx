import * as Switch from '@radix-ui/react-switch';

import { classNames } from '@/util/utils';

import type { DensityOrCount } from '@/features/cell-composition/types';

export function DensityOrCountToggle({
  densityOrCount,
  selectDensityOrCount,
}: {
  densityOrCount: DensityOrCount;
  selectDensityOrCount: (densityOrCount: DensityOrCount) => void;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="font-light">Display:</span>
      <div className="flex items-center">
        <span className={classNames(densityOrCount === 'count' && 'font-bold')}>Count</span>
        <Switch.Root
          className="group relative mx-4 flex h-[16px] w-8 items-center rounded-full border border-(--brain-ink) data-[state=checked]:bg-(--brain-ink)"
          title="density or count"
          data-testid="atlas-density-count-toggle"
          onCheckedChange={(checked) => {
            if (checked) {
              selectDensityOrCount('density');
            } else {
              selectDensityOrCount('count');
            }
          }}
        >
          <Switch.Thumb className="block h-[10px] w-[10px] translate-x-[2px] rounded-full transition-transform duration-100 will-change-transform group-[data-disabled]:bg-gray-500 data-[state=checked]:translate-x-4 data-[state=checked]:bg-(--brain-pane) data-[state=unchecked]:bg-(--brain-ink)" />
        </Switch.Root>
        <span className={classNames(densityOrCount === 'density' && 'font-bold')}>Density</span>
      </div>
    </div>
  );
}
