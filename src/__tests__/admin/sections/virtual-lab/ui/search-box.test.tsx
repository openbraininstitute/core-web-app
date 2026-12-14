import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SearchBox } from '@/admin/sections/virtual-lab/ui/search-box';
import { adminHref } from '@/admin/shell/admin-link';
import { ApiError } from '@/api/error';

const { lookUpIdsMock, pushMock } = vi.hoisted(() => ({
  lookUpIdsMock: vi.fn(),
  pushMock: vi.fn(),
}));

vi.mock('@/admin/sections/virtual-lab/api/admin', () => ({ lookUpIds: lookUpIdsMock }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: pushMock }) }));

const LAB_ID = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
const PROJECT_ID = '9b2c7e10-4d3a-4f6b-8e21-5a7c0d9e1f42';
const LAB = { id: LAB_ID, name: 'Cortex lab', deleted: true };
const PROJECT = { id: PROJECT_ID, name: 'Layer 5', deleted: false, virtual_lab_name: 'Cortex lab' };
const PROJECT_LINK = `https://staging.example.org/app/virtual-lab/${LAB_ID}/${PROJECT_ID}/data`;

function renderBox(onNameSearch = vi.fn()) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SearchBox placeholder="Search" onNameSearch={onNameSearch} />
    </QueryClientProvider>
  );
  return screen.getByPlaceholderText('Search');
}

const enter = (box: HTMLElement) => fireEvent.keyDown(box, { key: 'Enter', keyCode: 13 });
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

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
    expect(lookUpIdsMock).toHaveBeenCalledWith(LAB_ID, LAB_ID, expect.anything());

    enter(box);
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith(adminHref('vlab', LAB_ID)));
  });

  it('opens the lab on Enter right after pasting, before the panel shows it', async () => {
    lookUpIdsMock.mockResolvedValue({ lab: LAB, project: null });
    const box = renderBox();

    fireEvent.change(box, { target: { value: LAB_ID } });
    enter(box);

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith(adminHref('vlab', LAB_ID)));
  });

  it('shows the lab and the project of a link, and opens the project on Enter', async () => {
    lookUpIdsMock.mockResolvedValue({ lab: LAB, project: PROJECT });
    const box = renderBox();

    fireEvent.change(box, { target: { value: PROJECT_LINK } });

    expect(await screen.findByRole('link', { name: 'Layer 5' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Cortex lab' })).toBeTruthy();
    expect(lookUpIdsMock).toHaveBeenCalledWith(LAB_ID, PROJECT_ID, expect.anything());

    enter(box);
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith(adminHref('project', PROJECT_ID)));
  });

  it('says when the project in a link does not exist', async () => {
    lookUpIdsMock.mockResolvedValue({ lab: LAB, project: null });
    const box = renderBox();

    fireEvent.change(box, { target: { value: PROJECT_LINK } });

    expect(await screen.findByText('No project has the id in this link.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Cortex lab' })).toBeTruthy();
  });

  it('says when the lab in a link does not exist', async () => {
    lookUpIdsMock.mockResolvedValue({ lab: null, project: PROJECT });
    const box = renderBox();

    fireEvent.change(box, { target: { value: PROJECT_LINK } });

    expect(await screen.findByText('No virtual lab has the id in this link.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Layer 5' })).toBeTruthy();
  });

  it('says why the project in a link could not load', async () => {
    lookUpIdsMock.mockResolvedValue({
      lab: LAB,
      project: null,
      projectError: new ApiError('Boom', { status: 500 }),
    });
    const box = renderBox();

    fireEvent.change(box, { target: { value: PROJECT_LINK } });

    expect(await screen.findByText("Couldn't load the project in this link. Boom")).toBeTruthy();
  });

  it('does not open a hit once the box has changed', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    lookUpIdsMock.mockReturnValue(new Promise((done) => (resolve = done)));
    const box = renderBox();

    fireEvent.change(box, { target: { value: LAB_ID } });
    enter(box);
    fireEvent.change(box, { target: { value: 'Cortex' } });
    await act(async () => resolve({ lab: LAB, project: null }));
    await settle();

    expect(pushMock).not.toHaveBeenCalled();
  });

  it('stays put on a link whose lab does not exist', async () => {
    lookUpIdsMock.mockResolvedValue({ lab: null, project: null });
    const box = renderBox();

    fireEvent.change(box, { target: { value: PROJECT_LINK } });
    expect(
      await screen.findByText('No virtual lab or project has the ids in this link.')
    ).toBeTruthy();

    enter(box);
    await settle();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('says when no lab or project has the id', async () => {
    lookUpIdsMock.mockResolvedValue({ lab: null, project: null });
    const box = renderBox();

    fireEvent.change(box, { target: { value: LAB_ID } });

    expect(await screen.findByText('No virtual lab or project has this id.')).toBeTruthy();
    enter(box);
    await settle();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('says a link has no lab or project in it, without looking anything up', () => {
    const box = renderBox();

    fireEvent.change(box, { target: { value: 'https://example.com/somewhere' } });
    expect(screen.getByText('This link has no virtual lab or project in it.')).toBeTruthy();

    fireEvent.change(box, { target: { value: 'http://' } });
    expect(screen.getByText('This link has no virtual lab or project in it.')).toBeTruthy();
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
