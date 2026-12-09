import { describe, expect, it } from 'vitest';

import {
  campaignInfoOf,
  infoBlockKey,
  withCampaignInfo,
  withoutInfoErrors,
} from '@/features/scan-config/components/campaign-info/info-block';

import type { ErrorObject } from 'ajv';
import type { Config, ConfigSchema } from '@/features/scan-config/types';

/** A config's schema, cut down to its root elements' kinds. */
const SCHEMA = {
  properties: {
    type: { const: 'CircuitSimulationScanConfig', default: 'CircuitSimulationScanConfig' },
    info: { title: 'Info', ui_element: 'block_info' },
    initialize: { title: 'Initialization', ui_element: 'block_single' },
    stimuli: { title: 'Stimuli', ui_element: 'block_dictionary' },
  },
} as unknown as ConfigSchema;

const CONFIG = {
  type: 'CircuitSimulationScanConfig',
  info: { type: 'Info', campaign_name: null, campaign_description: null },
  initialize: { type: 'Initialize', simulation_length: 3000 },
  stimuli: {},
} as unknown as Config;

const error = (instancePath: string, keyword = 'x', params: Record<string, unknown> = {}) =>
  ({ instancePath, params, keyword, schemaPath: '#' }) as ErrorObject;

const notString = (field: string) => error(`/info/${field}`, 'type', { type: 'string' });
const missing = (instancePath: string, missingProperty: string) =>
  error(instancePath, 'required', { missingProperty });

describe('the info block', () => {
  it('is the root element obi-one declares a block_info', () => {
    expect(infoBlockKey(SCHEMA)).toBe('info');
    expect(infoBlockKey(null)).toBeUndefined();
  });

  it('is not found where obi-one still declares it a block_single, so it stays required', () => {
    const old = {
      properties: { info: { ui_element: 'block_single' } },
    } as unknown as ConfigSchema;
    expect(infoBlockKey(old)).toBeUndefined();
    const errors = [notString('campaign_name')];
    expect(withoutInfoErrors(errors, infoBlockKey(old))).toBe(errors);
  });

  it('drops the errors that only say the name or description is not filled in', () => {
    const kept = error('/initialize/simulation_length');
    expect(
      withoutInfoErrors(
        [
          notString('campaign_name'),
          notString('campaign_description'),
          missing('/info', 'campaign_name'),
          missing('/info', 'campaign_description'),
          missing('', 'info'),
          kept,
        ],
        infoBlockKey(SCHEMA)
      )
    ).toEqual([kept]);
  });

  it('keeps the other errors of the info block, so a value the schema refuses is still flagged', () => {
    const tooLong = error('/info/campaign_name', 'maxLength', { limit: 80 });
    const badPattern = error('/info/campaign_name', 'pattern', { pattern: '^[a-z]+$' });
    const otherField = notString('owner');
    const otherRequired = missing('/info', 'owner');
    const otherRoot = missing('', 'initialize');
    const lookalike = error('/information/x');
    const errors = [
      tooLong,
      badPattern,
      otherField,
      otherRequired,
      otherRoot,
      lookalike,
      notString('campaign_name'),
    ];
    expect(withoutInfoErrors(errors, infoBlockKey(SCHEMA))).toEqual(errors.slice(0, -1));
  });

  it('leaves no errors at all where its own were the only ones', () => {
    expect(withoutInfoErrors([notString('campaign_description')], infoBlockKey(SCHEMA))).toBeNull();
    expect(withoutInfoErrors(null, infoBlockKey(SCHEMA))).toBeNull();
  });

  it('reads the name and the description trimmed, empty where the config has none', () => {
    expect(campaignInfoOf(CONFIG, 'info')).toEqual({ campaign_name: '', campaign_description: '' });
    expect(campaignInfoOf({}, 'info')).toEqual({ campaign_name: '', campaign_description: '' });
    const held = { info: { campaign_name: ' A name ', campaign_description: 'What for' } };
    expect(campaignInfoOf(held, 'info')).toEqual({
      campaign_name: 'A name',
      campaign_description: 'What for',
    });
  });

  it('writes them into the block, keeping its type and the config it came from', () => {
    const named = withCampaignInfo(CONFIG, 'info', {
      campaign_name: 'A name',
      campaign_description: 'What it is for',
    });
    expect(named.info).toEqual({
      type: 'Info',
      campaign_name: 'A name',
      campaign_description: 'What it is for',
    });
    expect(named.initialize).toBe(CONFIG.initialize);
    expect(CONFIG.info).toEqual({ type: 'Info', campaign_name: null, campaign_description: null });
  });

  it('writes a half-filled pair as it is, the empty one as the form leaves it', () => {
    const half = withCampaignInfo(CONFIG, 'info', {
      campaign_name: 'A na',
      campaign_description: '',
    });
    expect(half.info).toEqual({ type: 'Info', campaign_name: 'A na', campaign_description: null });
  });

  it('gives the same config back where nothing was typed, or nothing changed', () => {
    expect(withCampaignInfo(CONFIG, 'info', { campaign_name: '', campaign_description: '' })).toBe(
      CONFIG
    );
    const named = withCampaignInfo(CONFIG, 'info', {
      campaign_name: 'A',
      campaign_description: 'B',
    });
    expect(withCampaignInfo(named, 'info', { campaign_name: 'A', campaign_description: 'B' })).toBe(
      named
    );
  });
});
