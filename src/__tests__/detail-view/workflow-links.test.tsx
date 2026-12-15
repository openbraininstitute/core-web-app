import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ViewVariant } from '@/constants';
import { WorkflowLinks } from '@/ui/segments/detail-view/workflow-links';
import { ENTITY_NAME_ACTIONS_SLOT_ID } from '@/ui/segments/explore/entity-name-display';

vi.mock('next/navigation', () => ({ usePathname: () => '/data/view/emodel/id/configuration' }));

describe('WorkflowLinks', () => {
  it('sits beside the entity name when the header has a slot for it', () => {
    render(
      <>
        <div id={ENTITY_NAME_ACTIONS_SLOT_ID} data-testid="slot" />
        <div data-testid="tab">
          <WorkflowLinks configHref="/config" outputHref="/output" variant={ViewVariant.Default} />
        </div>
      </>
    );

    const slot = screen.getByTestId('slot');
    expect(within(slot).getByTestId('workflow-link-config')).toHaveAttribute('href', '/config');
    expect(within(slot).getByTestId('workflow-link-output')).toHaveAttribute('href', '/output');
    expect(within(screen.getByTestId('tab')).queryByTestId('workflow-links')).toBeNull();
  });

  it('stays in the tab when the page has no name header', () => {
    render(
      <div data-testid="tab">
        <WorkflowLinks configHref="/config" outputHref={null} variant={ViewVariant.Default} />
      </div>
    );

    const links = within(screen.getByTestId('tab')).getByTestId('workflow-links');
    expect(within(links).getByTestId('workflow-link-config')).toBeInTheDocument();
    expect(within(links).queryByTestId('workflow-link-output')).toBeNull();
  });

  it('puts the icon before the label', () => {
    render(
      <WorkflowLinks configHref="/config" outputHref="/output" variant={ViewVariant.Default} />
    );

    for (const testId of ['workflow-link-config', 'workflow-link-output']) {
      const [first, second] = Array.from(screen.getByTestId(testId).children);
      expect(first?.querySelector('svg')).not.toBeNull();
      expect(second).toHaveTextContent(/^Workflow (config|output)$/);
    }
  });

  it('shows the icon in a white circle on the dark panel', () => {
    render(<WorkflowLinks configHref="/config" outputHref={null} variant={ViewVariant.Default} />);

    const badge = screen.getByTestId('workflow-link-config').firstElementChild;
    expect(badge).toHaveClass('bg-white', 'border-white', 'text-primary-9');
    expect(badge).not.toHaveClass('border-white/40');
  });
});
