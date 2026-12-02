import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { ArtifactsTab } from '@/features/logbook/log/artifacts-tab';
import { ArtifactKind } from '@/features/logbook/types';

import type { IArtifact } from '@/features/logbook/types';

const file = (path: string): IArtifact => {
  const name = path.split('/').pop() ?? path;
  return {
    id: path,
    name,
    where: path.split('/').slice(0, -1).join('/'),
    size: 10,
    savedAt: '2026-11-14T10:00:00Z',
    kind: ArtifactKind.Other,
    path,
    assetId: null,
    pageId: null,
  };
};
const data = [file('plots/rate.png'), file('results/control/v.csv'), file('notes.txt')];

vi.mock('@/features/logbook/api/log-files', async (original) => ({
  ...(await original<typeof import('@/features/logbook/api/log-files')>()),
  useArtifacts: () => ({ status: 'success', data }),
}));
vi.mock('@/features/logbook/log/context', () => ({
  useLogContext: () => ({ logId: 'log-1', project: { virtualLabId: 'lab', projectId: 'project' } }),
}));

const folder = (name: string) => screen.queryByTitle(`Open the folder ${name}`);
const fileCard = (name: string) => screen.queryByTitle(`Open ${name}`);
const items = (label: string) =>
  within(screen.getByRole('list', { name: label })).getAllByRole('listitem');
const folders = () =>
  items('Folders').map((item) => [
    item.querySelector('button')?.title.replace('Open the folder ', ''),
    item.textContent?.match(/\d+ items?$/)?.[0],
  ]);

test('folders open one inside the other, as in a file explorer, and the way back is kept', () => {
  const onOpen = vi.fn();
  render(<ArtifactsTab active={null} onOpen={onOpen} />);
  expect(folders()).toEqual([
    ['plots', '1 item'],
    ['results', '1 item'],
  ]);
  expect(fileCard('notes.txt')).not.toBeNull();
  expect(fileCard('rate.png')).toBeNull();
  expect(screen.queryByRole('navigation', { name: 'Folders' })).toBeNull();

  fireEvent.click(folder('results') as HTMLElement);
  expect(folders()).toEqual([['control', '1 item']]);
  expect(fileCard('notes.txt')).toBeNull();
  fireEvent.click(folder('control') as HTMLElement);
  fireEvent.click(fileCard('v.csv') as HTMLElement);
  expect(onOpen).toHaveBeenCalledWith('results/control/v.csv');
  const trail = within(screen.getByRole('navigation', { name: 'Folders' }));
  expect(trail.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    'Artifacts',
    'results',
    'control',
  ]);
});

test('the open folder is remembered when the tab is drawn anew, and the trail leads back up', () => {
  render(<ArtifactsTab active={null} onOpen={vi.fn()} />);
  expect(fileCard('v.csv')).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Up one folder' }));
  expect(folder('control')).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Artifacts' }));
  expect(folder('plots')).not.toBeNull();
});

test('a search lists the matching files of every folder together, each with its folder named', () => {
  render(<ArtifactsTab active="plots/rate.png" onOpen={vi.fn()} />);
  fireEvent.change(screen.getByPlaceholderText('Search 3 artifacts...'), {
    target: { value: '.' },
  });
  expect(folder('plots')).toBeNull();
  expect(items('Search results')).toHaveLength(3);
  expect(
    within(fileCard('v.csv') as HTMLElement).getByTitle('In the folder results / control')
  ).toBeTruthy();
  expect(
    within(fileCard('rate.png') as HTMLElement).getByTitle('In the folder plots')
  ).toBeTruthy();
  expect(fileCard('rate.png')?.getAttribute('aria-current')).toBe('true');
  expect(within(fileCard('notes.txt') as HTMLElement).queryByTitle(/In the folder/)).toBeNull();

  fireEvent.change(screen.getByPlaceholderText('Search 3 artifacts...'), {
    target: { value: 'zzz' },
  });
  expect(screen.getByText(/No artifact matches/)).toBeTruthy();
});
