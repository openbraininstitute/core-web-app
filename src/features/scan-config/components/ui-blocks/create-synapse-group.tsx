import { PlusOutlined } from '@ant-design/icons';

import { buildBlockDefaults } from '@/features/scan-config/components/hooks/block-defaults';
import { useCreateEntry } from '@/features/scan-config/components/hooks/create-entry';
import {
  hasSynapseGroups,
  MORPHOLOGY_LOCATIONS_CONFIG_KEY,
  SYNAPSE_GROUPS_CONFIG_KEY,
} from '@/features/scan-config/components/model-preview/morphology-locations-block';
import { type ConfigSchema, ScanConfigUIElementDict } from '@/features/scan-config/types';
import { useConfigValue } from '@/features/scan-config/use-config-store';

const PLACEMENT_STRATEGY_KEY = 'placement_strategy';

/**
 * A quiet action in a morphology-location block's form (Build Synaptome only) that adds a synapse
 * group through the same creation path as the block list (defaults from the schema, next free
 * name, opened in the form), with its `placement_strategy` set to this block. The synaptic model
 * stays unselected. The reference names the block itself, never a sweep value.
 */
export function CreateSynapseGroup({
  schema,
  entry,
  disabled,
}: {
  schema: ConfigSchema;
  entry: string;
  disabled: boolean;
}) {
  const createEntry = useCreateEntry();
  const groupsPresent = useConfigValue(hasSynapseGroups);
  const groups = schema.properties?.[SYNAPSE_GROUPS_CONFIG_KEY];
  if (
    !createEntry ||
    disabled ||
    !groupsPresent ||
    groups?.ui_element !== ScanConfigUIElementDict.BlockDictionary
  )
    return null;

  const variant = groups.additionalProperties.oneOf.find(
    (o) => o.properties && PLACEMENT_STRATEGY_KEY in o.properties
  );
  if (!variant) return null;

  return (
    <button
      type="button"
      data-testid="scan-config-create-synapse-group"
      title="Assign a synaptic model to these locations"
      className="text-primary-8 hover:bg-primary-9/10 mt-4 flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium"
      onClick={() =>
        createEntry(SYNAPSE_GROUPS_CONFIG_KEY, {
          ...buildBlockDefaults(variant),
          [PLACEMENT_STRATEGY_KEY]: {
            block_name: entry,
            block_dict_name: MORPHOLOGY_LOCATIONS_CONFIG_KEY,
          },
        })
      }
    >
      <PlusOutlined className="text-xs" />
      Assign synaptic model…
    </button>
  );
}
