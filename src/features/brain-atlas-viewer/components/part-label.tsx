import type { IHoveredPart } from '@/features/brain-atlas-viewer/types';

export function PartLabel({ part, hint }: { part: IHoveredPart; hint?: string }) {
  return (
    <div
      data-testid="brain-part-label"
      style={{ transform: `translate(${part.x + 16}px, ${part.y + 16}px)` }}
      className="pointer-events-none absolute top-0 left-0 z-10 flex max-w-72 items-center gap-2 rounded-full bg-(--brain-pane)/85 px-3 py-1.5 text-sm font-medium text-(--brain-ink) backdrop-blur-sm"
    >
      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: part.color }} />
      <span className="truncate">{part.name}</span>
      {hint && <span className="shrink-0 text-(--brain-ink)/70">{hint}</span>}
    </div>
  );
}
