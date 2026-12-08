import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StackedMeter } from '@/ui/molecules/stacked-meter';
import { foldSmallest } from '@/ui/molecules/stacked-meter/helpers';
import { MeterTone } from '@/ui/molecules/stacked-meter/types';

import type { TMeterPart } from '@/ui/molecules/stacked-meter/types';

const PARTS: TMeterPart[] = [
  { key: 'lab', label: 'Lab account', value: 4200, tone: MeterTone.Ink },
  { key: 'ca1', label: 'CA1 microcircuit', value: 5100, tone: MeterTone.Deep },
  { key: 'empty', label: 'Empty project', value: 0, tone: MeterTone.Mid },
  { key: 'held', label: 'Held for running jobs', value: 700, tone: MeterTone.Hatched },
];

describe('StackedMeter', () => {
  it('draws a part per non-zero value, sized by its value, and names every part', () => {
    render(<StackedMeter label="Credits" parts={PARTS} />);

    const meter = screen.getByRole('img');
    expect(meter).toHaveAccessibleName(
      'Credits: Lab account: 4,200 (42%), CA1 microcircuit: 5,100 (51%), Held for running jobs: 700 (7%)'
    );
    const segments = Array.from(meter.children) as HTMLElement[];
    expect(segments.map((segment) => segment.style.flexGrow)).toEqual(['4200', '5100', '700']);
    expect(segments[0]).toHaveAttribute('title', 'Lab account: 4,200 (42%)');
  });
});

describe('foldSmallest', () => {
  const projects = [5, 50, 20, 1, 30, 10, 2].map((value, i) => ({
    key: `p${i}`,
    label: `P${i}`,
    value,
    tone: MeterTone.Mid,
  }));
  const others = { key: 'others', label: 'Others', tone: MeterTone.Muted };

  it('keeps the largest parts in their order and sums the rest', () => {
    expect(foldSmallest(projects, 5, others).map(({ key, value }) => [key, value])).toEqual([
      ['p0', 5],
      ['p1', 50],
      ['p2', 20],
      ['p4', 30],
      ['p5', 10],
      ['others', 3],
    ]);
  });

  it('leaves a list that would fold a single part', () => {
    expect(foldSmallest(projects.slice(0, 6), 5, others)).toHaveLength(6);
  });
});
