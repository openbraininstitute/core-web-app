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
    // pinned to the detail panel (DetailViewBody), level with the entity name above
    <div data-testid="workflow-links" className="absolute top-4 right-10 flex gap-2">
      {configHref && (
        <div className="w-56">
          <Action
            kind={ActionKind.Link}
            href={configHref}
            variant={variant}
            icon={<SettingOutlined />}
            testId="workflow-link-config"
          >
            Workflow config
          </Action>
        </div>
      )}
      {outputHref && (
        <div className="w-56">
          <Action
            kind={ActionKind.Link}
            href={outputHref}
            variant={variant}
            icon={<BarChartOutlined />}
            testId="workflow-link-output"
          >
            Workflow output
          </Action>
        </div>
      )}
    </div>
  );
}
