import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import GenerateConfigButton from '@/features/scan-config/components/generate-config-button';
import { ScanTypePanel } from '@/features/scan-config/components/scan-mode/panel';
import { createScanConfigStore } from '@/features/scan-config/store';
import { ScanConfigActivity } from '@/features/scan-config/types';
import {
  ScanConfigErrorsProvider,
  ScanConfigStoreProvider,
} from '@/features/scan-config/use-config-store';

import { SCAN_SCHEMA, scanConfig } from './scan-type-fixtures';

import type { Config, ConfigSchema } from '@/features/scan-config/types';

const ANY_OBJECT = { type: 'object' } as unknown as ConfigSchema;

function renderPanel(config: Config, { schema = SCAN_SCHEMA, disabled = false } = {}) {
  const store = createScanConfigStore(config);
  const onPick = vi.fn();
  render(
    <ScanConfigStoreProvider store={store}>
      <ScanConfigErrorsProvider schema={ANY_OBJECT}>
        <ScanTypePanel schema={schema} disabled={disabled} onPick={onPick} />
        <GenerateConfigButton
          loading={false}
          campaignId=""
          activity={ScanConfigActivity.Simulate}
        />
      </ScanConfigErrorsProvider>
    </ScanConfigStoreProvider>
  );
  return { store, onPick };
}

const panel = () => screen.queryByTestId('scan-config-scan-panel');
const size = () => screen.getByTestId('scan-config-scan-size').textContent;
const generate = () => screen.getByTestId('scan-config-submit') as HTMLButtonElement;
const hint = (type: string) =>
  screen.getAllByTestId(`scan-config-scan-type-hint-${type}`)[0]?.textContent;
const SAME_LENGTHS = {
  initialize: { simulation_length: [100, 200] },
  stimuli: { 'Stimulus 1': { type: 'ConstantCurrentClampSomaticStimulus', amplitude: [0.1, 0.2] } },
};

const ONE_VALUE = { initialize: { simulation_length: 100 }, stimuli: {} };

describe('ScanTypePanel', () => {
  it('shows a grid with its size, once two fields are scanned', () => {
    renderPanel(scanConfig());

    expect(panel()).toHaveAttribute('data-scan-type', 'grid');
    expect(size()).toBe('12 = 3 × 2 × 2');
  });

  it('shows once one field holds several values, without a product to spell out', () => {
    renderPanel(scanConfig({ stimuli: {} }));

    expect(panel()).toHaveAttribute('data-scan-type', 'grid');
    expect(size()).toBe('3');
  });

  it('appears as soon as a single value becomes a list of two', () => {
    const { store } = renderPanel(scanConfig(ONE_VALUE));
    expect(panel()).toBeNull();

    act(() =>
      store.set((config) => ({ ...config, initialize: { simulation_length: [100, null] } }))
    );
    expect(panel()).toHaveAttribute('data-scan-type', 'grid');
  });

  it('is hidden while the only list holds one value, such as one picked model', () => {
    renderPanel(scanConfig({ initialize: { simulation_length: [100] }, stimuli: {} }));
    expect(panel()).toBeNull();
  });

  it('pairs the values of a single scanned field without holding Generate', () => {
    renderPanel(scanConfig({ stimuli: {}, scan_type: 'coupled' }));

    expect(size()).toBe('3');
    expect(screen.queryByTestId('scan-config-scan-mismatch')).toBeNull();
    expect(generate()).toBeEnabled();
  });

  it('is hidden while the schema has no scan type', () => {
    const { scan_type: _, ...properties } = SCAN_SCHEMA.properties as Record<string, unknown>;
    renderPanel(scanConfig(), { schema: { properties } as unknown as ConfigSchema });

    expect(panel()).toBeNull();
  });

  it('stays while the config is coupled, so it can be switched back', () => {
    renderPanel(scanConfig({ ...ONE_VALUE, scan_type: 'coupled' }));

    expect(panel()).toHaveAttribute('data-scan-type', 'coupled');
    expect(size()).toBe('1');
  });

  it('writes the scan type into the config, and leaves the lists as they are', () => {
    const { store } = renderPanel(scanConfig(SAME_LENGTHS));

    fireEvent.click(screen.getByTestId('scan-config-scan-type-switch'));
    expect(store.getSnapshot()).toEqual(scanConfig({ ...SAME_LENGTHS, scan_type: 'coupled' }));
    expect(size()).toBe('2');

    fireEvent.click(screen.getByTestId('scan-config-scan-type-grid'));
    expect(store.getSnapshot().scan_type).toBe('grid');
    expect(size()).toBe('4 = 2 × 2');
  });

  it('marks the short fields of a coupled scan, and holds Generate until they are filled', () => {
    const { store } = renderPanel(scanConfig({ scan_type: 'coupled' }));

    expect(screen.getByTestId('scan-config-scan-mismatch')).toBeInTheDocument();
    expect(
      screen.getAllByTestId('scan-config-scan-dimension').map((row) => row.textContent)
    ).toEqual([
      'Initialize · Duration3',
      'Stimulus 1 · Amplitude2 of 3',
      'clamp · Voltage levels · 1 · voltage2 of 3',
    ]);
    expect(generate()).toBeDisabled();

    act(() => store.set((config) => ({ ...config, ...SAME_LENGTHS })));
    expect(screen.queryByTestId('scan-config-scan-mismatch')).toBeNull();
    expect(generate()).toBeEnabled();
  });

  it('does not hold Generate over lists of different lengths in a grid', () => {
    renderPanel(scanConfig());
    expect(generate()).toBeEnabled();
  });

  it('gives the full name of every scanned field on hover, without math markers', () => {
    const schema = structuredClone(SCAN_SCHEMA) as unknown as {
      properties: { initialize: { properties: { simulation_length: { title: string } } } };
    };
    schema.properties.initialize.properties.simulation_length.title = 'Duration $t_{max}$';
    renderPanel(scanConfig(), { schema: schema as unknown as ConfigSchema });

    expect(
      screen.getAllByTestId('scan-config-scan-dimension').map((row) => row.getAttribute('title'))
    ).toEqual([
      'Initialize · Duration t_{max}',
      'Stimulus 1 · Amplitude',
      'clamp · Voltage levels · 1 · voltage',
    ]);
  });

  it('opens the block of a scanned field', () => {
    const { onPick } = renderPanel(scanConfig());

    fireEvent.click(screen.getByText('Amplitude'));
    expect(onPick).toHaveBeenCalledWith(
      expect.objectContaining({ root: 'stimuli', entry: 'Stimulus 1' })
    );
  });

  it('explains both types with the configurations each makes here, once the switch is focused', () => {
    renderPanel(scanConfig());
    expect(screen.queryByText(/Both give the same result/)).toBeNull();

    act(() => screen.getByTestId('scan-config-scan-type-switch').focus());
    expect(hint('grid')).toMatch(/^Grid: every combination .* Here: 12 configurations\.$/);
    expect(hint('coupled')).toMatch(
      /^Coupled: values are paired by position.* Here: 3 configurations\.$/
    );
    expect(screen.queryByText(/Both give the same result/)).toBeNull();
  });

  it('says both types give the same result while one field is scanned', () => {
    renderPanel(scanConfig({ stimuli: {} }));

    act(() => screen.getByTestId('scan-config-scan-type-switch').focus());
    expect(hint('grid')).toMatch(/Here: 3 configurations\.$/);
    expect(hint('coupled')).toMatch(/Here: 3 configurations\.$/);
    expect(screen.getAllByText(/Both give the same result/).length).toBeGreaterThan(0);
  });

  it('cannot be switched while disabled', () => {
    const { store } = renderPanel(scanConfig(), { disabled: true });

    fireEvent.click(screen.getByTestId('scan-config-scan-type-coupled'));
    expect(store.getSnapshot().scan_type).toBeUndefined();
  });
});
