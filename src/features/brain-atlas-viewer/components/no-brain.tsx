import { AllSpeciesAtlasCard } from '@/features/brain-atlas-viewer/all-species/all-species-atlas-card';
import { ATLAS_APPEARANCE } from '@/features/brain-atlas-viewer/constants';
import { useParentHierarchies } from '@/features/brain-region-hierarchy/hooks/use-brain-region-species';
import { PanelState } from '@/ui/molecules/panel-state';
import { PanelStatus } from '@/ui/molecules/panel-state/constants';

export function NoBrain({ taxonomyId }: { taxonomyId?: string }) {
  const parents = useParentHierarchies(taxonomyId);

  if (parents.length === 0) {
    return (
      <PanelState
        className="text-(--brain-ink)"
        status={PanelStatus.Empty}
        title="No 3D brain for this species yet"
      />
    );
  }

  return (
    <section
      aria-labelledby="no-brain"
      data-testid="no-brain"
      className="flex w-full max-w-2xl flex-col gap-5"
    >
      <div className="text-(--brain-ink)">
        <h2 id="no-brain" className="text-2xl font-semibold text-balance">
          A hybrid has no brain atlas of its own
        </h2>
        <p className="mt-1 text-base text-pretty text-(--brain-ink)/80">
          These are the brains of the species it combines. Open one to explore its regions.
        </p>
      </div>
      <ul className="grid auto-rows-[minmax(10rem,20rem)] grid-cols-2 gap-3">
        {parents.map((hierarchy) => (
          <li key={hierarchy.id} className="grid min-h-0 min-w-0">
            <AllSpeciesAtlasCard hierarchy={hierarchy} appearance={ATLAS_APPEARANCE} />
          </li>
        ))}
      </ul>
    </section>
  );
}
