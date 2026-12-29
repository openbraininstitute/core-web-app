import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RegionSearch } from '@/features/brain-region-hierarchy/components/region-search';
import { TreePlace } from '@/features/brain-region-hierarchy/constants';

import type { ITreeRegion } from '@/features/brain-region-hierarchy/types';

const region = (name: string, acronym: string, children: ITreeRegion[] = []): ITreeRegion => ({
  id: acronym,
  name,
  acronym,
  color: '#7ab2f2',
  children,
});

const root = region('root', 'root', [
  region('cerebral cortex', 'CX', [
    region('temporal lobe', 'TL', [region('fusiform gyrus', 'FG')]),
    region('occipital lobe', 'OL'),
  ]),
  region('thalamus', 'TH'),
]);

const spies = { onChoose: vi.fn(), onPreview: vi.fn() };
const box = () => screen.getByRole('combobox', { name: 'Brain region' });
const names = () => screen.getAllByRole('treeitem').map((item) => item.getAttribute('aria-label'));
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const press = (key: string) => fireEvent.keyDown(box(), { key });
const activeName = () =>
  document
    .getElementById(box().getAttribute('aria-activedescendant') ?? '')
    ?.getAttribute('aria-label');

describe('RegionSearch', () => {
  beforeEach(() => {
    spies.onChoose.mockClear();
    spies.onPreview.mockClear();
    Element.prototype.scrollIntoView = vi.fn();
    render(<RegionSearch tree={root} shapeless={new Set(['OL'])} selectedId="TL" {...spies} />);
  });

  it('names the region shown, until something is typed', () => {
    expect(box()).toHaveValue('Temporal lobe');
    act(() => box().focus());
    expect(box()).toHaveValue('Temporal lobe');
    type('');
    expect(box()).toHaveValue('');
    type('thal');
    expect(box()).toHaveValue('thal');
    act(() => box().blur());
    expect(box()).toHaveValue('Temporal lobe');
  });

  it('opens the tree on a click, down to the region shown', () => {
    expect(screen.queryByRole('tree')).not.toBeInTheDocument();
    act(() => box().focus());
    expect(names()).toEqual([
      'Whole brain',
      'Cerebral cortex',
      'Temporal lobe',
      'Fusiform gyrus',
      'Occipital lobe',
      'Thalamus',
    ]);
    expect(screen.getByRole('treeitem', { name: 'Temporal lobe' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });

  it('keeps and marks what matches, typing mistakes included', () => {
    act(() => box().focus());
    type('fusifrom');
    expect(names()).toEqual(['Whole brain', 'Cerebral cortex', 'Temporal lobe', 'Fusiform gyrus']);
    const found = screen.getByRole('treeitem', { name: 'Fusiform gyrus' });
    expect(found.querySelector('mark')).toHaveTextContent('Fusiform');
    expect(activeName()).toBe('Fusiform gyrus');
    type('xyzq');
    expect(screen.getByText('No region matches “xyzq”.')).toBeInTheDocument();
  });

  it('brings the best match into view, also when it is the region already shown', async () => {
    act(() => box().focus());
    await act(() => new Promise(requestAnimationFrame));
    vi.mocked(Element.prototype.scrollIntoView).mockClear();
    type('temporal');
    await act(() => new Promise(requestAnimationFrame));
    expect(activeName()).toBe('Temporal lobe');
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it('leaves nothing of a search once its text is deleted', () => {
    vi.useFakeTimers();
    act(() => box().focus());
    const all = names();
    type('thal');
    act(() => vi.runAllTimers());
    expect(names()).toEqual(['Whole brain', 'Thalamus']);
    expect(spies.onPreview).toHaveBeenLastCalledWith('TH');

    type('');
    act(() => vi.runAllTimers());
    expect(names()).toEqual(all);
    expect(spies.onPreview).toHaveBeenLastCalledWith(null);
    expect(activeName()).toBeUndefined();
    press('ArrowDown');
    expect(activeName()).toBe('Whole brain');
    vi.useRealTimers();
  });

  it('shows the selected region again for a match without a shape', () => {
    vi.useFakeTimers();
    act(() => box().focus());
    type('thal');
    act(() => vi.runAllTimers());
    type('occip');
    act(() => vi.runAllTimers());
    expect(activeName()).toBe('Occipital lobe');
    expect(spies.onPreview).toHaveBeenLastCalledWith(null);
    vi.useRealTimers();
  });

  it('chooses with the keyboard, then closes', () => {
    act(() => box().focus());
    press('ArrowDown');
    expect(activeName()).toBe('Fusiform gyrus');
    press('Enter');
    expect(spies.onChoose).toHaveBeenCalledWith('FG');
    expect(screen.queryByRole('tree')).not.toBeInTheDocument();
  });

  it('shows a region in the brain once the pointer rests on it', () => {
    vi.useFakeTimers();
    act(() => box().focus());
    const point = (name: string) =>
      fireEvent.pointerMove(within(screen.getByRole('tree')).getByText(name));
    point('Thalamus');
    point('Cerebral cortex');
    act(() => vi.runAllTimers());
    expect(spies.onPreview.mock.calls.filter(([id]) => id)).toEqual([['CX']]);
    vi.useRealTimers();
  });

  it('opens and closes a branch without choosing it', () => {
    act(() => box().focus());
    const cortex = screen.getByRole('treeitem', { name: 'Cerebral cortex' });
    fireEvent.click(within(cortex).getByRole('button', { name: 'Close Cerebral cortex' }));
    expect(names()).toEqual(['Whole brain', 'Cerebral cortex', 'Thalamus']);
    expect(spies.onChoose).not.toHaveBeenCalled();
  });

  it('leaves everything as it was on Escape', () => {
    act(() => box().focus());
    type('thal');
    press('Escape');
    expect(screen.queryByRole('tree')).not.toBeInTheDocument();
    expect(box()).toHaveValue('Temporal lobe');
    expect(spies.onPreview).toHaveBeenLastCalledWith(null);
    expect(spies.onChoose).not.toHaveBeenCalled();
  });
});

describe('RegionSearch unfolding under its field', () => {
  const onOpenChange = vi.fn();
  const show = () =>
    render(
      <RegionSearch
        tree={root}
        shapeless={new Set()}
        selectedId="TL"
        place={TreePlace.Unfolded}
        onOpenChange={onOpenChange}
        {...spies}
      />
    );

  beforeEach(() => {
    onOpenChange.mockClear();
    spies.onChoose.mockClear();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('unfolds on focus, and folds again once a region is chosen', () => {
    show();
    expect(screen.queryByRole('tree')).not.toBeInTheDocument();
    act(() => box().focus());
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    fireEvent.click(within(screen.getByRole('tree')).getByText('Thalamus'));
    expect(spies.onChoose).toHaveBeenCalledWith('TH');
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(screen.queryByRole('tree')).not.toBeInTheDocument();
  });

  it('folds with its close button, choosing nothing', () => {
    show();
    act(() => box().focus());
    fireEvent.click(screen.getByRole('button', { name: 'Close the brain regions' }));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(spies.onChoose).not.toHaveBeenCalled();
    expect(box()).toHaveValue('Temporal lobe');
  });

  it('says it is closed when it goes away while open', () => {
    const { unmount } = show();
    act(() => box().focus());
    unmount();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });
});

describe.each(Object.values(TreePlace))('RegionSearch with its tree in place "%s"', (place) => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    render(
      <RegionSearch
        tree={root}
        shapeless={new Set()}
        selectedId="TL"
        place={place}
        onChoose={vi.fn()}
      />
    );
  });

  it('lets a click into its text box', () => {
    const isAllowed = fireEvent.mouseDown(screen.getByRole('combobox'));
    expect(isAllowed).toBe(true);
  });

  it.runIf(place !== TreePlace.Always)('takes the focus on "/"', () => {
    fireEvent.keyDown(document.body, { key: '/' });
    expect(box()).toHaveFocus();
    expect(screen.getByRole('tree')).toBeInTheDocument();
  });
});
