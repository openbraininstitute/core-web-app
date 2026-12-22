import { WheelGesturesPlugin } from 'embla-carousel-wheel-gestures';
import { kebabCase } from 'es-toolkit/compat';

import { useFlags } from '@/features/feature-flags';
import { Carousel, CarouselContent, CarouselItem } from '@/ui/molecules/carousel';
import {
  listWorkflows,
  WorkflowListContextDict,
  WorkflowListSortDict,
} from '@/ui/segments/workflows/config';
import { MenuHeading } from '@/ui/segments/workflows/elements/menu-heading';
import { MenuItem } from '@/ui/segments/workflows/elements/menu-item';
import { onSelfClick } from '@/ui/segments/workflows/elements/on-self-click';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TActivityValue } from '@/ui/segments/workflows/config';

/** Kebab, so the id reads the same as the `/configure/{type}` URL segment. */
function typeTestId(targetType: TExtendedEntitiesTypeDict | undefined): string | undefined {
  return targetType ? `workflow-type-${kebabCase(targetType)}` : undefined;
}

export function TypesMenu({
  current,
  category,
  onItemClick,
  onBlankClick,
}: {
  current: TExtendedEntitiesTypeDict | null;
  category: TActivityValue | null;
  onItemClick: (v: TExtendedEntitiesTypeDict | null) => void;
  /** A click on the menu itself, between and around its cards. */
  onBlankClick?: () => void;
}) {
  const featureFlags = useFlags();
  const onBlank = onSelfClick(onBlankClick);

  if (!category) return null;
  const options = listWorkflows({
    activity: category,
    flags: featureFlags,
    context: WorkflowListContextDict.Configure,
    sort: WorkflowListSortDict.Order,
  });

  return (
    <Carousel
      key={`workflow-types-menu-${category}`}
      id={`workflow-types-menu-${category}`}
      data-testid={`workflow-types-menu-${category}`}
      opts={{
        align: 'start',
        containScroll: 'trimSnaps',
        slidesToScroll: 2,
        skipSnaps: true,
        loop: false,
      }}
      className="relative"
      plugins={[WheelGesturesPlugin()]}
      onClick={onBlank}
    >
      <MenuHeading title="Type" onBlankClick={onBlankClick} />
      <CarouselContent
        className="items-stretch"
        viewportClassName="-mx-4 -my-5 px-4 py-5"
        onClick={onBlank}
      >
        {options.map(({ targetType, disabled, entity, label, legacy }) => {
          return (
            <CarouselItem
              key={`type-selector-${targetType ?? `${entity.group}-${label}`}`}
              className="w-max basis-1/2 py-2 md:basis-1/3! lg:basis-1/5! 2xl:basis-1/6!"
              onClick={onBlank}
            >
              <MenuItem<TExtendedEntitiesTypeDict | null>
                testId={typeTestId(targetType)}
                group={entity.group}
                active={current === targetType}
                value={targetType ?? null}
                disabled={disabled}
                legacy={legacy}
                title={label}
                onClick={onItemClick}
              />
            </CarouselItem>
          );
        })}
      </CarouselContent>
    </Carousel>
  );
}
