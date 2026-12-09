'use client';

import { BarChartOutlined, SettingOutlined } from '@ant-design/icons';
import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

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

/**
 * The Configuration tab's links to the generating workflow, beside the entity name; above the
 * form when the page has no name header.
 */
export function WorkflowLinks({ configHref, outputHref, variant }: Props) {
  // undefined on the server: the slot is in the layout's DOM, so it can only be looked up in the browser
  const slot = useSyncExternalStore(noSubscription, findSlot, noSlotOnServer);

  if (slot === undefined || (!configHref && !outputHref)) return null;

  const links = (
    <div data-testid="workflow-links" className={cn('flex gap-2', !slot && 'mb-3 justify-end')}>
      {configHref && (
        <Action
          kind={ActionKind.Link}
          href={configHref}
          variant={variant}
          icon={<SettingOutlined />}
          testId="workflow-link-config"
          compact
        >
          Workflow config
        </Action>
      )}
      {outputHref && (
        <Action
          kind={ActionKind.Link}
          href={outputHref}
          variant={variant}
          icon={<BarChartOutlined />}
          testId="workflow-link-output"
          compact
        >
          Workflow output
        </Action>
      )}
    </div>
  );

  return slot ? createPortal(links, slot) : links;
}
