import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SectionType } from '@/features/circuit-viewer/section-type';
import {
  labelText,
  MAX_DETAILED_LABELS,
  MorphologyLocationLabels,
} from '@/features/scan-config/components/circuit-viz/morphology-location/labels';

import type { LocationLabel } from '@/features/scan-config/components/circuit-viz/morphology-location/use-location-selection';

const label = (over: Partial<LocationLabel> = {}, index = 2): LocationLabel => ({
  marker: {
    sectionType: SectionType.BasalDendrite,
    sonataSectionId: 12,
    offset: 0.4321,
  },
  entry: 'basal_strategy',
  index,
  screen: { x: 0.5, y: 0.5 },
  visible: true,
  color: '#1b6ef3',
  ...over,
});

describe('the location tag text', () => {
  it('names the block and row, then type, section and offset when detailed', () => {
    expect(labelText(label(), { named: false, detailed: true })).toEqual({
      title: 'basal_strategy #3',
      detail: 'Basal[12] @ 0.43',
    });
  });
  it('leads the detail with the node of a per-neuron row', () => {
    const text = labelText(label({ marker: { ...label().marker, nodeId: 7 } }), {
      named: false,
      detailed: true,
    });
    expect(text.detail).toBe('node 7 · Basal[12] @ 0.43');
  });
  it('is one short line when compact, with the block name only among several blocks', () => {
    expect(labelText(label(), { named: true, detailed: false })).toEqual({
      title: 'basal_strategy #3',
    });
    expect(labelText(label(), { named: false, detailed: false })).toEqual({ title: '#3' });
    const node = label({ marker: { nodeId: 7 } });
    expect(labelText(node, { named: false, detailed: false })).toEqual({ title: 'node 7 · #3' });
  });
  it('copes with a missing type, section id or offset', () => {
    const bare = label({ marker: {} });
    expect(labelText(bare, { named: false, detailed: true }).detail).toBe('Section[—]');
    const apical = label({
      marker: { sectionType: SectionType.ApicalDendrite, sonataSectionId: 1 },
    });
    expect(labelText(apical, { named: false, detailed: true }).detail).toBe('Apical[1]');
  });
});

describe('the location tags', () => {
  it('show detail up to the threshold and only titles above it', () => {
    const many = (n: number) =>
      Array.from({ length: n }, (_, i) => label({ screen: { x: 0.1, y: 0.1 } }, i));
    const { unmount } = render(<MorphologyLocationLabels labels={many(MAX_DETAILED_LABELS)} />);
    expect(screen.getAllByText('Basal[12] @ 0.43')).toHaveLength(MAX_DETAILED_LABELS);
    unmount();
    render(<MorphologyLocationLabels labels={many(MAX_DETAILED_LABELS + 1)} more={4} />);
    expect(screen.queryByText('Basal[12] @ 0.43')).toBeNull();
    expect(screen.getByText('+4 more')).toBeTruthy();
  });
});
