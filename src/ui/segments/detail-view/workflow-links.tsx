'use client';

import { BarChartOutlined, SettingOutlined } from '@ant-design/icons';

import { Action, ActionKind } from '@/ui/molecules/side-menu-action';

import type { TViewVariant } from '@/constants';

type Props = {
  configHref: string | null;
  outputHref: string | null;
  variant: TViewVariant;
};

/** The Configuration tab's links to the generating workflow, styled like the side menu actions. */
export function WorkflowLinks({ configHref, outputHref, variant }: Props) {
  if (!configHref && !outputHref) return null;

  return (
    <div data-testid="workflow-links" className="mb-3 flex justify-end gap-2">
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
}
