import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { EntityDeleteMenu } from '@/features/entity-delete/entity-delete-menu';
import {
  DeleteBlockerKind,
  DeleteItemRole,
  type TDeletePlan,
  type TDeletePlanResult,
} from '@/features/entity-delete/types';

import type { ReactNode } from 'react';

const mocks = vi.hoisted(() => ({
  getDeletePlan: vi.fn(),
  deleteEntityWithOutputs: vi.fn(),
  replace: vi.fn(),
}));

vi.mock('@/api/entity-delete', () => ({ getDeletePlan: mocks.getDeletePlan }));
vi.mock('@/features/entity-delete/actions', () => ({
  deleteEntityWithOutputs: mocks.deleteEntityWithOutputs,
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: mocks.replace }) }));
vi.mock('@/components/notification', () => ({
  useAppNotification: () => ({ success: vi.fn(), error: vi.fn() }),
}));

const ENTITY_ID = 'memodel-1';

const plan: TDeletePlan = {
  id: ENTITY_ID,
  type: 'memodel',
  typeLabel: 'ME-model',
  name: 'L5 TPC',
  items: [
    {
      id: ENTITY_ID,
      type: 'memodel',
      typeLabel: 'ME-model',
      name: 'L5 TPC',
      role: DeleteItemRole.Selected,
    },
    {
      id: 'vr-1',
      type: 'validation_result',
      typeLabel: 'Validation result',
      name: 'vr-1',
      role: DeleteItemRole.Dependent,
    },
    {
      id: 'vr-2',
      type: 'validation_result',
      typeLabel: 'Validation result',
      name: 'vr-2',
      role: DeleteItemRole.Dependent,
    },
    {
      id: 'run-1',
      type: 'task_activity',
      typeLabel: 'Run',
      name: 'ME-model build: L5',
      role: DeleteItemRole.Run,
    },
  ],
  blocker: null,
  keptWorkflows: ['ME-model build: L5'],
};

function renderMenu(isPublic = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(
    <EntityDeleteMenu
      extendedType="memodel"
      entityId={ENTITY_ID}
      typeLabel="ME-model"
      ctx={{ virtualLabId: 'vl-1', projectId: 'project-1' }}
      parentLink="/data"
      isPublic={isPublic}
      variant="light"
    />,
    { wrapper }
  );
}

const openMenu = () =>
  fireEvent.keyDown(screen.getByTestId('data-view-action-more'), { key: 'Enter' });

// jsdom has no top layer; a modal is just an open dialog here.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('EntityDeleteMenu', () => {
  it('reads the plan when the menu opens and says the item only opens a dialog', async () => {
    mocks.getDeletePlan.mockResolvedValue({ ok: true, plan } satisfies TDeletePlanResult);
    renderMenu();
    expect(mocks.getDeletePlan).not.toHaveBeenCalled();

    openMenu();

    expect(await screen.findByText('Delete ME-model')).toBeInTheDocument();
    expect(
      await screen.findByText('Opens a confirmation dialog. Nothing is deleted until you confirm.')
    ).toBeInTheDocument();
  });

  it('opens the review with the linked items and the kept workflow', async () => {
    mocks.getDeletePlan.mockResolvedValue({ ok: true, plan } satisfies TDeletePlanResult);
    renderMenu();
    openMenu();
    await screen.findByText('Opens a confirmation dialog. Nothing is deleted until you confirm.');

    fireEvent.click(screen.getByTestId('data-view-action-delete'));

    expect(await screen.findByText('Delete L5 TPC?')).toBeInTheDocument();
    expect(screen.getByText('2 validation results')).toBeInTheDocument();
    expect(screen.getByText('Run: ME-model build: L5')).toBeInTheDocument();
    expect(
      screen.getByText(
        'The workflow “ME-model build: L5” will be kept. Its status will revert to Generated.'
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Delete 4 items/ })).toBeDisabled();
    expect(mocks.deleteEntityWithOutputs).not.toHaveBeenCalled();
  });

  it('shows why a blocked delete is refused and opens nothing', async () => {
    mocks.getDeletePlan.mockResolvedValue({
      ok: true,
      plan: {
        ...plan,
        blocker: {
          kind: DeleteBlockerKind.WorkflowInput,
          entityId: ENTITY_ID,
          entityName: 'L5 TPC',
          entityTypeLabel: 'ME-model',
          byName: 'Synaptome build: L4',
        },
      },
    } satisfies TDeletePlanResult);
    renderMenu();
    openMenu();

    const reason = await screen.findByText(
      'This ME-model is used as an input of the workflow “Synaptome build: L4”.'
    );
    expect(reason).toBeInTheDocument();
    expect(screen.getByTestId('data-view-action-delete')).toHaveAttribute('aria-disabled', 'true');

    fireEvent.click(screen.getByTestId('data-view-action-delete'));
    await waitFor(() => expect(screen.queryByText('Delete L5 TPC?')).not.toBeInTheDocument());
  });

  it('refuses a public entity without asking the server', async () => {
    renderMenu(true);
    openMenu();

    expect(await screen.findByText('Public entities cannot be deleted.')).toBeInTheDocument();
    expect(mocks.getDeletePlan).not.toHaveBeenCalled();
  });
});
