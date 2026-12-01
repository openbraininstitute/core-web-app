import { isPlainObject } from '@/features/scan-config/components/utils';
import {
  type Config,
  type ConfigSchema,
  type ICampaignInfo,
  ScanConfigUIElementDict,
} from '@/features/scan-config/types';

import type { ErrorObject } from 'ajv';

/** The root element obi-one declares a `block_info`; undefined where it is still a `block_single`. */
export function infoBlockKey(schema: ConfigSchema | null | undefined): string | undefined {
  return Object.entries(schema?.properties ?? {}).find(
    ([, element]) =>
      'ui_element' in element && element.ui_element === ScanConfigUIElementDict.BlockInfo
  )?.[0];
}

const INFO_FIELDS: ReadonlyArray<keyof ICampaignInfo> = ['campaign_name', 'campaign_description'];

/** An ajv error saying only that the name or description is not filled in: absent, or null. */
function isUnfilledError(error: ErrorObject, key: string) {
  const { missingProperty = '' } = error.params as { missingProperty?: string };
  if (error.keyword === 'type') {
    return INFO_FIELDS.some((field) => error.instancePath === `/${key}/${field}`);
  }
  return (
    error.keyword === 'required' &&
    ((error.instancePath === '' && missingProperty === key) ||
      (error.instancePath === `/${key}` && INFO_FIELDS.some((field) => field === missingProperty)))
  );
}

/** The errors without those that only say the `block_info` `key` is not filled in. */
export function withoutInfoErrors<T extends ErrorObject>(
  errors: T[] | null | undefined,
  key: string | undefined
): T[] | null {
  if (!errors) return null;
  if (!key) return errors;
  const kept = errors.filter((error) => !isUnfilledError(error, key));
  return kept.length > 0 ? kept : null;
}

/** The name and description the config holds under `key`, trimmed; empty where it has none. */
export function campaignInfoOf(config: Config, key: string): ICampaignInfo {
  const block = config[key];
  const text = (field: keyof ICampaignInfo) => {
    const value = isPlainObject(block) ? block[field] : undefined;
    return typeof value === 'string' ? value.trim() : '';
  };
  return {
    campaign_name: text('campaign_name'),
    campaign_description: text('campaign_description'),
  };
}

/** The config with the name and description written into its `block_info`, an empty one as null. */
export function withCampaignInfo(config: Config, key: string, info: ICampaignInfo): Config {
  const held = config[key];
  const block = isPlainObject(held) ? held : {};
  const name = info.campaign_name || null;
  const description = info.campaign_description || null;
  if (
    (block.campaign_name ?? null) === name &&
    (block.campaign_description ?? null) === description
  )
    return config;
  return {
    ...config,
    [key]: { ...block, campaign_name: name, campaign_description: description },
  } as Config;
}
