import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SearchBox } from '@/admin/sections/virtual-lab/ui/search-box';
import { adminHref } from '@/admin/shell/admin-link';

const { lookUpIdsMock, pushMock } = vi.hoisted(() => ({
  lookUpIdsMock: vi.fn(),
  pushMock: vi.fn(),
}));

vi.mock('@/admin/sections/virtual-lab/api/admin', () => ({ lookUpIds: lookUpIdsMock }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: pushMock }) }));

const LAB_ID = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
const LAB = { id: LAB_ID, name: 'Cortex lab', deleted: true };

function renderBox(onNameSearch = vi.fn()) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SearchBox placeholder="Search" onNameSearch={onNameSearch} />
    </QueryClientProvider>
  );
  return screen.getByPlaceholderText('Search');
}

const enter = (box: HTMLElement) => fireEvent.keyDown(box, { key: 'Enter', keyCode: 13 });

beforeEach(() => {
  vi.clearAllMocks();
});

describe('SearchBox', () => {
  it('finds a lab from a pasted id and opens it on Enter', async () => {
    lookUpIdsMock.mockResolvedValue({ lab: LAB, project: null });
    const box = renderBox();

    fireEvent.change(box, { target: { value: LAB_ID.toUpperCase() } });

    expect(await screen.findByRole('link', { name: 'Cortex lab' })).toBeTruthy();
    expect(screen.getByText('Deleted')).toBeTruthy();
    expect(lookUpIdsMock).toHaveBeenCalledWith(
      { labId: LAB_ID, projectId: LAB_ID },
      expect.anything()
    );

    enter(box);
    expect(pushMock).toHaveBeenCalledWith(adminHref('vlab', LAB_ID));
  });

  it('says when no lab or project has the id', async () => {
    lookUpIdsMock.mockResolvedValue({ lab: null, project: null });
    const box = renderBox();

    fireEvent.change(box, { target: { value: LAB_ID } });

    expect(await screen.findByText('No virtual lab or project has this id.')).toBeTruthy();
    enter(box);
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('says a link has no lab in it, without looking anything up', () => {
    const box = renderBox();

    fireEvent.change(box, { target: { value: 'https://example.com/somewhere' } });

    expect(screen.getByText('This link has no virtual lab in it.')).toBeTruthy();
    expect(lookUpIdsMock).not.toHaveBeenCalled();
  });

  it('sends anything else to the name search', () => {
    const onNameSearch = vi.fn();
    const box = renderBox(onNameSearch);

    fireEvent.change(box, { target: { value: ' Cortex ' } });
    enter(box);

    expect(onNameSearch).toHaveBeenCalledWith('Cortex');
    expect(screen.queryByTestId('admin-search-matches')).toBeNull();
  });
});
