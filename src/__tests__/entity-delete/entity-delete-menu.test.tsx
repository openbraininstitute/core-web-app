import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { EntityDeleteMenu } from '@/features/entity-delete/entity-delete-menu';
import {
  DeleteBlockerKind,
  DeleteFailure,
  DeleteItemRole,
  type TDeletePlan,
  type TDeletePlanResult,
} from '@/features/entity-delete/types';

import type { ReactNode } from 'react';

const mocks = vi.hoisted(() => ({
  getDeletePlan: vi.fn(),
  deleteEntityWithOutputs: vi.fn(),
  replace: vi.fn(),
  notifyError: vi.fn(),
}));

vi.mock('@/api/entity-delete', () => ({ getDeletePlan: mocks.getDeletePlan }));
vi.mock('@/features/entity-delete/actions', () => ({
  deleteEntityWithOutputs: mocks.deleteEntityWithOutputs,
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: mocks.replace }) }));
vi.mock('es-toolkit', async (importOriginal) => ({
  ...(await importOriginal<typeof import('es-toolkit')>()),
  delay: async () => undefined,
}));
vi.mock('@/components/notification', () => ({
  useAppNotification: () => ({ success: vi.fn(), error: mocks.notifyError }),
}));

const ENTITY_ID = 'memodel-1';

const plan: TDeletePlan = {
  id: ENTITY_ID,
  type: 'memodel',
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
      typeLabel: 'Workflow execution',
      name: 'ME-model build: L5',
      role: DeleteItemRole.Run,
    },
  ],
  blocker: null,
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

const openMenu = () => fireEvent.click(screen.getByTestId('data-view-action-more'));
const deleteButton = () => screen.getByTestId('data-view-action-delete');

/** The reason sits in the disabled button's tooltip, which its wrapper opens on focus. */
async function tooltipOf(text: string) {
  const wrapper = deleteButton().parentElement;
  if (wrapper) fireEvent.focus(wrapper);
  return (await screen.findAllByText(text))[0];
}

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
  it('reads the plan only once More actions is expanded, then enables Delete', async () => {
    mocks.getDeletePlan.mockResolvedValue({ ok: true, plan } satisfies TDeletePlanResult);
    renderMenu();
    expect(screen.queryByTestId('data-view-action-delete')).not.toBeInTheDocument();
    expect(mocks.getDeletePlan).not.toHaveBeenCalled();

    openMenu();

    expect(screen.getByTestId('data-view-action-more')).toHaveAttribute('aria-expanded', 'true');
    expect(deleteButton()).toHaveTextContent(/^Delete$/);
    await waitFor(() => expect(deleteButton()).toBeEnabled());
    expect(mocks.getDeletePlan).toHaveBeenCalledOnce();
  });

  it('does not read the plan when the pointer or focus only passes over More actions', () => {
    renderMenu();
    const more = screen.getByTestId('data-view-action-more');

    fireEvent.pointerEnter(more);
    fireEvent.focus(more);

    expect(mocks.getDeletePlan).not.toHaveBeenCalled();
  });

  it('opens the review with the linked items', async () => {
    mocks.getDeletePlan.mockResolvedValue({ ok: true, plan } satisfies TDeletePlanResult);
    renderMenu();
    openMenu();
    await waitFor(() => expect(deleteButton()).toBeEnabled());

    fireEvent.click(deleteButton());

    expect(await screen.findByText('Delete L5 TPC?')).toBeInTheDocument();
    expect(screen.getByText('2 validation results')).toBeInTheDocument();
    expect(screen.getByText('Workflow execution: ME-model build: L5')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Delete 4 items/ })).toBeEnabled();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(mocks.deleteEntityWithOutputs).not.toHaveBeenCalled();
  });

  it('deletes on one click of the confirm button', async () => {
    mocks.getDeletePlan.mockResolvedValue({ ok: true, plan } satisfies TDeletePlanResult);
    mocks.deleteEntityWithOutputs.mockResolvedValue({ ok: true, deleted: plan.items });
    renderMenu();
    openMenu();
    await waitFor(() => expect(deleteButton()).toBeEnabled());
    fireEvent.click(deleteButton());

    fireEvent.click(await screen.findByRole('button', { name: /Delete 4 items/ }));

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/data'));
    expect(mocks.deleteEntityWithOutputs).toHaveBeenCalledWith(
      expect.objectContaining({ confirmedIds: plan.items.map(({ id }) => id) })
    );
  });

  it('leaves the page when a partial delete already removed the entity', async () => {
    const run = plan.items.filter(({ role }) => role === DeleteItemRole.Run);
    mocks.getDeletePlan.mockResolvedValue({ ok: true, plan } satisfies TDeletePlanResult);
    mocks.deleteEntityWithOutputs.mockResolvedValue({
      ok: false,
      reason: DeleteFailure.Partial,
      deleted: plan.items.filter(({ role }) => role !== DeleteItemRole.Run),
      remaining: run,
    });
    renderMenu();
    openMenu();
    await waitFor(() => expect(deleteButton()).toBeEnabled());
    fireEvent.click(deleteButton());

    fireEvent.click(await screen.findByRole('button', { name: /Delete 4 items/ }));

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/data'));
    expect(mocks.notifyError).toHaveBeenCalledWith(
      expect.objectContaining({ description: expect.stringContaining('3 of 4 items were deleted') })
    );
  });

  it('after a lost answer, shows what is left only once the set stops changing', async () => {
    const keep = (ids: string[]): TDeletePlanResult => ({
      ok: true,
      plan: { ...plan, items: plan.items.filter(({ id }) => ids.includes(id)) },
    });
    const midway = keep([ENTITY_ID, 'vr-2', 'run-1']);
    const left = keep([ENTITY_ID, 'run-1']);
    mocks.getDeletePlan
      .mockResolvedValueOnce({ ok: true, plan } satisfies TDeletePlanResult)
      .mockResolvedValueOnce(midway)
      .mockResolvedValueOnce(midway)
      .mockResolvedValue(left);
    mocks.deleteEntityWithOutputs.mockRejectedValue(new TypeError('Failed to fetch'));
    renderMenu();
    openMenu();
    await waitFor(() => expect(deleteButton()).toBeEnabled());
    fireEvent.click(deleteButton());

    fireEvent.click(await screen.findByRole('button', { name: /Delete 4 items/ }));

    expect(await screen.findByRole('button', { name: /Delete 2 items/ })).toBeInTheDocument();
    expect(screen.getByText(/The connection was lost/)).toBeInTheDocument();
    expect(mocks.getDeletePlan).toHaveBeenCalledTimes(6);
  });

  it('disables a blocked delete and gives the reason in a tooltip', async () => {
    const reason =
      'This ME-model cannot be deleted because it is an input of the workflow “Synaptome build: L4”.';
    mocks.getDeletePlan.mockResolvedValue({
      ok: true,
      plan: {
        ...plan,
        blocker: {
          kind: DeleteBlockerKind.WorkflowInput,
          selectedTypeLabel: 'ME-model',
          entityId: ENTITY_ID,
          entityName: 'L5 TPC',
          entityTypeLabel: 'ME-model',
          byName: 'Synaptome build: L4',
        },
      },
    } satisfies TDeletePlanResult);
    renderMenu();
    openMenu();
    await waitFor(() => expect(mocks.getDeletePlan).toHaveBeenCalled());

    await waitFor(async () => expect(await tooltipOf(reason)).toBeInTheDocument());
    expect(deleteButton()).toBeDisabled();

    fireEvent.click(deleteButton());
    expect(screen.queryByText('Delete L5 TPC?')).not.toBeInTheDocument();
  });

  it('says the check failed and reads the plan again on Try again', async () => {
    mocks.getDeletePlan
      .mockRejectedValueOnce(new Error('Could not check what would be deleted'))
      .mockResolvedValue({ ok: true, plan } satisfies TDeletePlanResult);
    renderMenu();
    openMenu();

    const retry = await screen.findByTestId('data-view-action-delete-retry');
    expect(deleteButton()).toBeDisabled();
    expect(
      await tooltipOf("Couldn't check whether this ME-model can be deleted.")
    ).toBeInTheDocument();

    fireEvent.click(retry);

    await waitFor(() => expect(deleteButton()).toBeEnabled());
    expect(screen.queryByTestId('data-view-action-delete-retry')).not.toBeInTheDocument();
    expect(mocks.getDeletePlan).toHaveBeenCalledTimes(2);
  });

  it('asks to sign in again, without Try again, when the session expired', async () => {
    mocks.getDeletePlan.mockResolvedValue({
      ok: false,
      reason: DeleteFailure.SignedOut,
    } satisfies TDeletePlanResult);
    renderMenu();
    openMenu();
    await waitFor(() => expect(mocks.getDeletePlan).toHaveBeenCalled());

    expect(
      await tooltipOf('Your session has expired. Sign in again to delete this ME-model.')
    ).toBeInTheDocument();
    expect(deleteButton()).toBeDisabled();
    expect(screen.queryByTestId('data-view-action-delete-retry')).not.toBeInTheDocument();
  });

  it('disables Delete for a public entity without asking the server', async () => {
    renderMenu(true);
    openMenu();

    expect(deleteButton()).toBeDisabled();
    expect(
      await tooltipOf('This ME-model cannot be deleted because it is public.')
    ).toBeInTheDocument();
    expect(mocks.getDeletePlan).not.toHaveBeenCalled();
  });
});
