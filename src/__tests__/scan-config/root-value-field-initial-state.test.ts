import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useConfigStoreSetup } from '@/features/scan-config/components/hooks/schema';
import { isRootBlockElement, ScanConfigUIElementDict } from '@/features/scan-config/types';

import type { Config, ConfigSchema } from '@/features/scan-config/types';

// as obi-one's OpenAPI document gives it once dereferenced: FastAPI drops the `null` default
const SCAN_TYPE = {
  anyOf: [{ enum: ['grid', 'coupled'], title: 'ScanType', type: 'string' }, { type: 'null' }],
  title: 'Scan type',
  ui_hidden: true,
};

const INFO = {
  title: 'Info',
  ui_element: ScanConfigUIElementDict.BlockSingle,
  properties: { campaign_name: { title: 'Name', default: 'campaign' } },
};

const schemaWith = (properties: Record<string, unknown>) =>
  ({
    properties: { type: { const: 'CircuitSimulationScanConfig' }, ...properties },
  }) as unknown as ConfigSchema;

function initialState(schema: ConfigSchema, initialConfig?: Config) {
  const { result } = renderHook(() => useConfigStoreSetup({ schema, model: null, initialConfig }));
  return result.current.getSnapshot();
}

describe('a root field that holds one value', () => {
  const schema = schemaWith({ scan_type: SCAN_TYPE, info: INFO });

  it('starts a new config at null', () => {
    expect(initialState(schema)).toEqual({
      type: 'CircuitSimulationScanConfig',
      scan_type: null,
      info: { campaign_name: 'campaign' },
    });
  });

  it('keeps the value of a reopened campaign', () => {
    expect(initialState(schema, { scan_type: 'coupled' }).scan_type).toBe('coupled');
  });

  it('starts a campaign saved before the field at null', () => {
    expect(initialState(schema, { info: { campaign_name: 'old' } }).scan_type).toBeNull();
  });

  it('takes the default the schema gives', () => {
    const withDefault = schemaWith({ scan_type: { ...SCAN_TYPE, default: 'grid' } });
    expect(initialState(withDefault).scan_type).toBe('grid');
  });

  it('is left out when the schema does not have it, though the stored form does', () => {
    const older = schemaWith({ info: INFO });
    expect(initialState(older, { scan_type: 'coupled' })).not.toHaveProperty('scan_type');
  });

  it('is not a block element', () => {
    expect(isRootBlockElement(schema.properties.scan_type)).toBe(false);
    expect(isRootBlockElement(schema.properties.type)).toBe(false);
    expect(isRootBlockElement(schema.properties.info)).toBe(true);
  });
});
