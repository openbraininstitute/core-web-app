'use client';

import { BarChartOutlined, SettingOutlined } from '@ant-design/icons';
import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import { Action, ActionKind } from '@/ui/molecules/side-menu-action';
import { ENTITY_NAME_ACTIONS_SLOT_ID } from '@/ui/segments/explore/entity-name-display';
import { cn } from '@/utils/css-class';

import type { TViewVariant } from '@/constants';

const noSubscription = () => () => {};
// read after commit too, so a slot rendered in the same pass as the tab is still found
const findSlot = () => document.getElementById(ENTITY_NAME_ACTIONS_SLOT_ID);
const noSlotOnServer = () => undefined;

type Props = {
  configHref: string | null;
  outputHref: string | null;
  variant: TViewVariant;
};

/**
 * The Configuration tab's links to the generating workflow, beside the entity name; above the
 * form when the page has no name header.
 */
export function WorkflowLinks({ configHref, outputHref, variant }: Props) {
  const slot = useSyncExternalStore(noSubscription, findSlot, noSlotOnServer);
  const items = [
    {
      href: configHref,
      icon: <SettingOutlined />,
      testId: 'workflow-link-config',
      label: 'Workflow config',
    },
    {
      href: outputHref,
      icon: <BarChartOutlined />,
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
