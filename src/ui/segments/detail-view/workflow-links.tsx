'use client';

import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import { ConfigurationIcon, ResultsIcon } from '@/components/icons';
import { Action, ActionKind } from '@/ui/molecules/side-menu-action';
import { ENTITY_NAME_ACTIONS_SLOT_ID } from '@/ui/segments/explore/entity-name-display';
import { cn } from '@/utils/css-class';

import type { TViewVariant } from '@/constants';

const noSubscription = () => () => {};
const findSlot = () => document.getElementById(ENTITY_NAME_ACTIONS_SLOT_ID);
const noSlotOnServer = () => undefined;

type Props = {
  configHref: string | null;
  outputHref: string | null;
  variant: TViewVariant;
};

/** Links to the generating workflow, beside the entity name, or above the form without a name header */
export function WorkflowLinks({ configHref, outputHref, variant }: Props) {
  const slot = useSyncExternalStore(noSubscription, findSlot, noSlotOnServer);
  const items = [
    {
      href: configHref,
      icon: <ConfigurationIcon className="size-4" />,
      testId: 'workflow-link-config',
      label: 'Workflow config',
    },
    {
      href: outputHref,
      icon: <ResultsIcon className="size-4" />,
      testId: 'workflow-link-output',
      label: 'Workflow output',
    },
  ].flatMap(({ href, ...item }) => (href ? [{ ...item, href }] : []));

  if (slot === undefined || items.length === 0) return null;

  const links = (
    <div data-testid="workflow-links" className={cn('flex gap-2', !slot && 'mb-3 justify-end')}>
      {items.map(({ href, icon, testId, label }) => (
        <Action
          key={testId}
          kind={ActionKind.Link}
          href={href}
          variant={variant}
          icon={icon}
          testId={testId}
          compact
        >
          {label}
        </Action>
      ))}
    </div>
  );

  return slot ? createPortal(links, slot) : links;
}
