import {
  RiCheckboxMultipleBlankLine,
  RiFileCopy2Line,
  RiFileCopyLine,
  RiFolderLine,
  RiGitBranchLine,
  RiPencilLine,
} from '@remixicon/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render as renderUi, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EntityTypeDict } from '@/api/entitycore/types';
import { TaskConfigType } from '@/api/entitycore/types/entities/task-config';
import { WorkflowType } from '@/api/entitycore/types/entities/workflow-run';
import { EntityLifecycleStatus, LifecycleStatusBadge } from '@/ui/molecules/lifecycle-status-badge';
import { WorkflowActivityActionsCell } from '@/ui/segments/workflows/elements/workflow-activity-cells';
import { WorkflowDetailsEditor } from '@/ui/segments/workflows/elements/workflow-details-editor';
import { keyBuilder } from '@/ui/use-query-keys/workspace';

import type { ReactElement, ReactNode } from 'react';
import type { IWorkflowRun } from '@/api/entitycore/types/entities/workflow-run';

const navigate = vi.fn();
const updateEntity = vi.fn();

vi.mock('@bprogress/next', () => ({ useRouter: () => ({ push: navigate }) }));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'vlab', projectId: 'proj' }),
}));
vi.mock('@/components/notification', () => ({
  useAppNotification: () => ({ info: vi.fn() }),
}));
vi.mock('@/api/entitycore/queries/general/entity', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  updateEntity: (args: unknown) => updateEntity(args),
}));

/** Every render inside a query client and the editor a row's Edit opens, as in the table. */
function render(
  ui: ReactElement,
  client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
) {
  return renderUi(ui, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <WorkflowDetailsEditor>{children}</WorkflowDetailsEditor>
      </QueryClientProvider>
    ),
  });
}

const ACTIONS = [
  'Edit name and description',
  'View configuration',
  'View results',
  'Duplicate',
  'Copy ID',
];

const ROW_ID = '11111111-1111-1111-1111-111111111111';

const row = (over: Record<string, unknown> = {}) =>
  ({
    id: ROW_ID,
    name: 'A campaign',
    type: EntityTypeDict.TaskConfig,
    workflow_type: WorkflowType.MEModelBuildCampaign,
    task_config_type: TaskConfigType.MEModelBuildCampaign,
    execution_status_counts: {},
    ...over,
  }) as unknown as IWorkflowRun;

/** A workflow type entitycore may list before the web app knows it. */
const UNKNOWN_WORKFLOW = { workflow_type: 'aind_ephys_preprocessing__campaign' };

function cell(over: Record<string, unknown> = {}) {
  return <WorkflowActivityActionsCell row={row(over)} value="" rowIndex={0} />;
}

/** Actions are icons: the accessible name is the only label, and it matches the tooltip. */
const action = (label: string) => screen.queryByLabelText(label);

/** Path data of a standalone icon, so a test can name the mark instead of a literal. */
function glyph(icon: React.ReactElement): string | null {
  const { container, unmount } = render(icon);
  const d = container.querySelector('svg path')?.getAttribute('d') ?? null;
  unmount();
  return d;
}

const isDisabled = (label: string) =>
  (action(label) as HTMLButtonElement | null)?.disabled ?? false;

beforeEach(() => {
  navigate.mockClear();
  updateEntity.mockReset();
});

describe('WorkflowActivityActionsCell', () => {
  it('renders one control per action, always all of them', () => {
    render(cell());

    for (const label of ACTIONS) {
      expect(action(label), `expected a "${label}" control`).toBeTruthy();
    }
  });

  it('gives each control a distinct icon', () => {
    render(cell());

    // remixicon renders its glyph as a <path d="…">, so the path data identifies the icon
    const glyphs = ACTIONS.map(
      (label) => action(label)?.querySelector('svg path')?.getAttribute('d') ?? null
    );

    expect(glyphs.every(Boolean)).toBe(true);
    expect(new Set(glyphs).size).toBe(glyphs.length);
  });

  it('pins each action to its intended mark', () => {
    render(cell());
    const glyphOf = (label: string) =>
      action(label)?.querySelector('svg path')?.getAttribute('d') ?? null;

    // "all four differ" passes for two copy variants that look alike at 16px
    expect(glyphOf('Edit name and description')).toBe(glyph(<RiPencilLine />));
    expect(glyphOf('View configuration')).toBe(glyph(<RiFolderLine />));
    expect(glyphOf('Duplicate')).toBe(glyph(<RiGitBranchLine />));
    expect(glyphOf('Copy ID')).toBe(glyph(<RiFileCopyLine />));

    for (const copyFamily of [
      <RiFileCopyLine key="a" />,
      <RiFileCopy2Line key="b" />,
      <RiCheckboxMultipleBlankLine key="c" />,
    ]) {
      expect(glyphOf('Duplicate')).not.toBe(glyph(copyFamily));
    }
  });

  it('makes every control round and pill-height, so the row lines up', () => {
    const { container } = render(
      <>
        {cell()}
        <LifecycleStatusBadge status={EntityLifecycleStatus.Active} />
      </>
    );

    const badge = container.querySelector<HTMLElement>('[data-slot="badge"]');
    expect(badge?.className).toContain('h-8');

    for (const label of ACTIONS) {
      const el = action(label) as HTMLElement;
      expect(el.className, `"${label}" should be round`).toContain('rounded-full');
      expect(el.className, `"${label}" should match the pill height`).toContain('size-8');
    }
  });

  it('navigates by link for the actions that are navigations', () => {
    render(cell());

    // a real anchor, so middle-click and open-in-new-tab work
    expect(action('View configuration')?.tagName).toBe('A');
    expect(action('View configuration')).toHaveAttribute('href');
  });

  it('DISABLES rather than hides the actions of a type the web app does not know', () => {
    render(cell(UNKNOWN_WORKFLOW));

    for (const label of ['View configuration', 'View results', 'Duplicate']) {
      expect(action(label)).toBeTruthy();
      expect(isDisabled(label), `"${label}" should be disabled`).toBe(true);
    }
    expect(isDisabled('Copy ID')).toBe(false);
  });

  it('opens a campaign from its stored form, whatever its inputs', () => {
    // the row carries no inputs: the editor loads the campaign through `origin`
    render(
      cell({
        workflow_type: WorkflowType.CircuitExtractionCampaign,
        task_config_type: TaskConfigType.CircuitExtractionCampaign,
      })
    );

    expect(action('View configuration')?.getAttribute('href')).toContain(`origin=${ROW_ID}`);
    // the detail-view results route has nothing to open for this campaign; the editor does
    expect(action('View results')?.getAttribute('href')).toContain('tab=extractions');
    expect(isDisabled('Duplicate')).toBe(false);
  });

  it('reads the workflow of each row from its workflow type', () => {
    render(
      cell({
        type: EntityTypeDict.SimulationCampaign,
        task_config_type: null,
        workflow_type: WorkflowType.SimulationCampaignCircuitSmall,
      })
    );

    expect(action('View configuration')?.getAttribute('href')).toContain(
      '/workflows/simulate/configure/'
    );
    expect(action('View results')?.getAttribute('href')).toContain('tab=simulations');
  });

  it('shows the title on hover — including for a DISABLED action', async () => {
    render(cell(UNKNOWN_WORKFLOW));
    const tooltip = () => document.querySelector('[data-slot="tooltip-content"]');

    // a disabled button receives no pointer events; the wrapping span owns the hover
    expect(isDisabled('Duplicate')).toBe(true);
    expect(tooltip()).toBeNull();

    fireEvent.pointerEnter(action('Duplicate') as HTMLElement);
    fireEvent.focus(action('Duplicate') as HTMLElement);

    await waitFor(() => expect(tooltip()).toBeTruthy());
    expect(tooltip()?.textContent).toContain('Duplicate');
  });

  it('copies the row id and confirms through the tooltip label', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    render(cell());
    fireEvent.click(action('Copy ID') as HTMLElement);

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(ROW_ID));
    // the label carries the confirmation
    await waitFor(() => expect(action('Copied')).toBeTruthy());
  });

  it('duplicates through the router when clicked', () => {
    render(
      cell({
        workflow_type: WorkflowType.IonChannelModelingCampaign,
        task_config_type: TaskConfigType.IonChannelModelingCampaign,
      })
    );

    expect(isDisabled('Duplicate')).toBe(false);
    fireEvent.click(action('Duplicate') as HTMLElement);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate.mock.calls[0][0]).toContain('mode=duplicate');
  });
});

describe('editing the name and description of a row', () => {
  const open = () => {
    render(cell());
    fireEvent.click(action('Edit name and description') as HTMLElement);
  };
  const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
  const save = () => screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement;

  it('opens a dialog holding the current name', () => {
    open();

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(field('Name').value).toBe('A campaign');
    expect(field('Description').value).toBe('');
  });

  it('stays open, with what was typed, when the table lets go of the row’s cell', () => {
    const { rerender } = render(cell());
    fireEvent.click(action('Edit name and description') as HTMLElement);
    fireEvent.change(field('Name'), { target: { value: 'Half typed' } });

    rerender(<span />);

    expect(screen.queryByTestId('workflow-activity-row-actions')).toBeNull();
    expect(field('Name').value).toBe('Half typed');
  });

  it('saves the trimmed name and description to the entity, then closes', async () => {
    updateEntity.mockResolvedValue({});
    open();

    fireEvent.change(field('Name'), { target: { value: '  Renamed  ' } });
    fireEvent.change(field('Description'), { target: { value: 'What it is for ' } });
    fireEvent.click(save());

    await waitFor(() =>
      expect(updateEntity).toHaveBeenCalledWith({
        type: EntityTypeDict.TaskConfig,
        id: ROW_ID,
        data: { name: 'Renamed', description: 'What it is for' },
        context: { virtualLabId: 'vlab', projectId: 'proj' },
      })
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('refreshes the workflows table once saved', async () => {
    updateEntity.mockResolvedValue({});
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const listing = keyBuilder.workflowActivity({ virtualLabId: 'vlab', projectId: 'proj' });
    client.setQueryData(listing, { rows: [] });
    render(cell(), client);
    fireEvent.click(action('Edit name and description') as HTMLElement);

    fireEvent.change(field('Name'), { target: { value: 'Renamed' } });
    fireEvent.click(save());

    await waitFor(() => expect(client.getQueryState(listing)?.isInvalidated).toBe(true));
  });

  it('saves only the field that was edited, leaving the other as the entity has it', async () => {
    updateEntity.mockResolvedValue({});
    open();

    fireEvent.change(field('Name'), { target: { value: 'Renamed' } });
    fireEvent.click(save());

    await waitFor(() => expect(updateEntity).toHaveBeenCalled());
    expect(updateEntity.mock.calls[0][0].data).toEqual({ name: 'Renamed' });
  });

  it('offers Save only once something changed, and never for an empty name', () => {
    open();
    expect(save().disabled).toBe(true);

    fireEvent.change(field('Name'), { target: { value: '   ' } });
    expect(save().disabled).toBe(true);

    fireEvent.change(field('Name'), { target: { value: 'Renamed' } });
    expect(save().disabled).toBe(false);
  });

  it('says why a save failed and stays open', async () => {
    updateEntity.mockRejectedValue(new Error('Not allowed'));
    open();

    fireEvent.change(field('Name'), { target: { value: 'Renamed' } });
    fireEvent.click(save());

    expect((await screen.findByRole('alert')).textContent).toContain('Not allowed');
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
