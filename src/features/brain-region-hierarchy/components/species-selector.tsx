'use client';

import { RiArrowDownSLine, RiCheckboxCircleFill } from '@remixicon/react';
import { kebabCase } from 'es-toolkit/compat';

import {
  AllSpeciesIcon,
  SpeciesIcon,
} from '@/features/brain-region-hierarchy/components/species-icon';
import { SELECTOR_TITLE } from '@/features/brain-region-hierarchy/constants';
import { AllSpeciesDisplayName } from '@/features/brain-region-hierarchy/context';
import { orderHierarchiesBySpeciesDisplayNames } from '@/features/brain-region-hierarchy/helpers';
import {
  type IHierarchyWithSpecies,
  type IWorkspaceSpecies,
  SPECIES_SHORT_NAMES,
  SPECIES_SUBTITLES,
  SpeciesSelectionMode,
} from '@/features/brain-region-hierarchy/types';
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/ui/molecules/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';
import { cn } from '@/utils/css-class';

export function speciesOptionTestId(scientificName: string): string {
  return `species-selector-option__${kebabCase(scientificName)}`;
}

/**
 * value emitted by the dropdown when the user picks "All":
 * the literal from SPECIES_SELECTION_MODE (`'all'`).
 */
type SpeciesSelectorValue = string | typeof SpeciesSelectionMode.All;

interface SpeciesSelectorProps {
  displaySpecies: IWorkspaceSpecies | null;
  workspaceHierarchyId: string;
  isAllMode: boolean;
  isLoading: boolean;
  allowAllSpecies: boolean;
  remoteAvailableHierarchies: IHierarchyWithSpecies[] | undefined;
  onSpeciesChange: (hierarchyIdOrMode: SpeciesSelectorValue) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * species selector dropdown for brain region hierarchy
 *
 * displays available species with their common names (e.g., "Human", "Mouse")
 * and scientific names in the dropdown options.
 */
export function SpeciesSelector({
  displaySpecies,
  workspaceHierarchyId,
  isAllMode,
  isLoading,
  allowAllSpecies,
  remoteAvailableHierarchies,
  onSpeciesChange,
  disabled = false,
  className,
}: SpeciesSelectorProps) {
  if (isLoading) {
    return (
      <div className={cn('flex flex-col gap-1 py-2', className)}>
        <span className={SELECTOR_TITLE}>Species</span>
        <div className="h-4 w-16 animate-pulse rounded-full bg-gray-200" />
      </div>
    );
  }

  if (!remoteAvailableHierarchies?.length) {
    return null;
  }

  const selectedHierarchyId = displaySpecies?.hierarchId ?? workspaceHierarchyId;

  const options = orderHierarchiesBySpeciesDisplayNames(remoteAvailableHierarchies).map((h) => ({
    ...h.species,
    hierarchId: h.id,
  }));

  const currentValue = isAllMode ? SpeciesSelectionMode.All : selectedHierarchyId || '';
  const triggerLabel = isAllMode ? AllSpeciesDisplayName : displaySpecies?.displayName;

  return (
    <span
      id="species-selector"
      data-testid="species-selector"
      className={cn('flex w-full min-w-0 items-center py-2', className)}
    >
      <Select value={currentValue} onValueChange={onSpeciesChange} disabled={disabled}>
        <SelectTrigger
          size="sm"
          className={cn(
            'h-auto min-h-8 gap-1 rounded-full border-none bg-transparent px-0 py-0 shadow-none',
            'focus:ring-0 focus-visible:ring-0',
            'transition-colors duration-150',
            isAllMode ? 'w-full cursor-pointer justify-between' : 'w-full min-w-0 cursor-pointer'
          )}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          icon={<RiArrowDownSLine className="size-5.5 text-primary-8" />}
        >
          <div className="flex min-w-0 flex-1 flex-col items-start overflow-hidden">
            <span className={SELECTOR_TITLE}>Species</span>
            <Tooltip disableHoverableContent>
              <TooltipTrigger asChild>
                <span className="text-primary-9 block w-full min-w-0 truncate text-left text-base leading-5 font-bold">
                  {triggerLabel}
                </span>
              </TooltipTrigger>
              <TooltipContent
                avoidCollisions
                side="top"
                sideOffset={0}
                className="bg-white shadow-bnb text-primary-8 border-gray-200"
                arrowClassName="bg-white"
              >
                {triggerLabel}
              </TooltipContent>
            </Tooltip>
          </div>
        </SelectTrigger>
        <SelectContent
          className="min-w-50 max-h-80 z-9999 bg-white border-background"
          position="popper"
          sideOffset={6}
          alignOffset={0}
          align="start"
        >
          {allowAllSpecies && (
            <SelectItem
              id="species-selector-option__all"
              data-testid="species-selector-option__all"
              key={SpeciesSelectionMode.All}
              value={SpeciesSelectionMode.All}
              className={cn(
                'group/option cursor-pointer py-2.5 pr-10 pl-3',
                '[&_.select-icon-wrapper]:top-4'
              )}
              checkIconClassName="text-primary-8 size-5 ite"
              checkIcon={<RiCheckboxCircleFill className="text-primary-8" />}
            >
              <div className="flex items-center gap-3">
                <AllSpeciesIcon className="group-data-highlighted/option:text-primary-6 group-hover/option:text-primary-6 size-6 text-gray-400 transition-colors duration-150" />
                <div className="flex flex-col">
                  <span
                    className={cn('text-base font-medium text-primary-8', {
                      'font-bold': isAllMode,
                    })}
                  >
                    All
                  </span>
                  <span className="text-xs text-gray-400">All species</span>
                </div>
              </div>
            </SelectItem>
          )}
          {options.map((species) => (
            <SelectItem
              id={speciesOptionTestId(species.name)}
              data-testid={speciesOptionTestId(species.name)}
              data-hierarchy-id={species.hierarchId}
              key={species.hierarchId}
              value={species.hierarchId}
              className={cn(
                'group/option cursor-pointer py-2.5 pr-10 pl-3',
                '[&_.select-icon-wrapper]:top-4'
              )}
              checkIconClassName="text-primary-8 size-5 ite"
              checkIcon={<RiCheckboxCircleFill className="text-primary-8" />}
            >
              <div className="flex items-center gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center">
                  <SpeciesIcon
                    taxonomyId={species.taxonomyId}
                    className="group-data-highlighted/option:text-primary-6 group-hover/option:text-primary-6 size-6 text-gray-400 transition-colors duration-150"
                  />
                </span>
                <div className="flex flex-col">
                  <span
                    className={cn('text-base font-medium text-primary-8', {
                      'font-bold': !isAllMode && selectedHierarchyId === species.hierarchId,
                    })}
                  >
                    {SPECIES_SHORT_NAMES[species.name] ?? species.displayName}
                  </span>
                  <span className="text-xs text-gray-400">
                    {SPECIES_SUBTITLES[species.name] ?? species.name}
                  </span>
                </div>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </span>
  );
}
