'use client';

import { usePathname } from 'next/navigation';

import { type TViewVariant, ViewVariant } from '@/constants';
import { DetailViewSectionsDict } from '@/entity-configuration/definitions/types';
import { ExpandableText } from '@/ui/molecules/more-less-text';
import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';

/** id of the spot beside the entity name where a detail tab can put its own actions */
export const ENTITY_NAME_ACTIONS_SLOT_ID = 'entity-name-actions';

type EntityNameDisplayProps = {
  name: string;
  description?: string | null;
  variant?: TViewVariant;
};

export function EntityNameDisplay({
  name,
  description,
  variant = ViewVariant.Default,
}: EntityNameDisplayProps) {
  const pathname = usePathname();

  // Extract section from pathname (last segment after the entity ID)
  const pathSegments = pathname.split('/').filter(Boolean);
  const currentSection = pathSegments[pathSegments.length - 1] || '';

  // Only show entity name for Overview section
  // Hide it for Analysis, RelatedPublications, and RelatedArtifacts
  const shouldHide =
    currentSection === DetailViewSectionsDict.Analysis ||
    currentSection === DetailViewSectionsDict.RelatedPublications ||
    currentSection === DetailViewSectionsDict.RelatedArtifacts;

  if (shouldHide) {
    return null;
  }

  if (variant === ViewVariant.Light) {
    return (
      <div className="mb-4">
        <div className="text-neutral-4 uppercase">Name</div>
        <div className="text-primary-8 line-clamp-3 text-2xl font-bold">{name}</div>
      </div>
    );
  }

  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="line-clamp-3 min-w-0 text-2xl font-bold text-white">{name}</div>
        <div id={ENTITY_NAME_ACTIONS_SLOT_ID} className="flex shrink-0 gap-2 empty:hidden" />
      </div>
      {description && (
        <ExpandableText
          id="entity-description"
          text={description}
          collapsedLines={3}
          className="text-white mt-2 text-base leading-6"
          btnWrapperClassName="mt-1"
        >
          {({ isExpanded, toggle }) => (
            <button
              type="button"
              onClick={toggle}
              className="text-sm text-white/90 underline decoration-white/40 underline-offset-2 hover:text-white"
            >
              {isExpanded ? 'Show less' : 'Show more'}
            </button>
          )}
        </ExpandableText>
      )}
    </div>
  );
}

type EntityNameDisplayWrapperProps = {
  children: ReactNode;
  variant?: TViewVariant;
};

export function EntityNameDisplayWrapper({
  children,
  variant = ViewVariant.Default,
}: EntityNameDisplayWrapperProps) {
  const pathname = usePathname();

  // Extract section from pathname (last segment after the entity ID)
  const pathSegments = pathname.split('/').filter(Boolean);
  const currentSection = pathSegments[pathSegments.length - 1] || '';

  // Adjust height based on whether entity name is shown
  const shouldHide =
    currentSection === DetailViewSectionsDict.Analysis ||
    currentSection === DetailViewSectionsDict.RelatedPublications ||
    currentSection === DetailViewSectionsDict.RelatedArtifacts;

  return (
    <div
      className={cn({
        'h-full': shouldHide,
        'h-[calc(100%-7rem)]': !shouldHide && variant === ViewVariant.Light,
      })}
    >
      {children}
    </div>
  );
}
