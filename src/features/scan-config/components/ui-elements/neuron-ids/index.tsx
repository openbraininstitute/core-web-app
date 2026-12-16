import { Button } from 'antd';
import { useState } from 'react';

import IdListFrame from '@/features/scan-config/components/ui-elements/neuron-ids/id-list-frame';
import {
  DEFAULT_NEURON_ID_LIST_NAME,
  NEURON_ID_LISTS_COLLAPSE_AFTER,
} from '@/features/scan-config/constants';
import { neuronIdListName } from '@/features/scan-config/helpers';

import type { TNeuronIdList } from '@/features/scan-config/types';

function frameKeys(keys: readonly number[], count: number): number[] {
  if (keys.length >= count) return keys.slice(0, count);
  const next = Math.max(-1, ...keys) + 1;
  return [...keys, ...Array.from({ length: count - keys.length }, (_, i) => next + i)];
}

/** The ID lists of a `neuron_ids` field, one frame each; several lists scan one coordinate each. */
export default function NeuronIds({
  lists,
  disabled,
  onChange,
}: {
  lists: TNeuronIdList[];
  disabled: boolean;
  onChange: (lists: TNeuronIdList[]) => void;
}) {
  const [storedKeys, setKeys] = useState<number[]>([]);
  const [openKeys, setOpenKeys] = useState<ReadonlySet<number>>(() => new Set());

  const keys = frameKeys(storedKeys, lists.length);
  const scanned = lists.length > 1;
  const collapsible = lists.length > NEURON_ID_LISTS_COLLAPSE_AFTER;
  const names = lists.map(neuronIdListName);

  const addList = () => {
    const key = Math.max(-1, ...keys) + 1;
    setKeys([...keys, key]);
    setOpenKeys(new Set(openKeys).add(key));
    onChange([...lists, { name: DEFAULT_NEURON_ID_LIST_NAME, elements: [] }]);
  };

  const removeList = (index: number) => {
    setKeys(keys.filter((_, i) => i !== index));
    onChange(lists.filter((_, i) => i !== index));
  };

  const toggleList = (key: number) => {
    const next = new Set(openKeys);
    if (!next.delete(key)) next.add(key);
    setOpenKeys(next);
  };

  return (
    <div className="flex w-full flex-col gap-3">
      {lists.map((list, i) => (
        <IdListFrame
          key={keys[i]}
          list={list}
          index={i}
          disabled={disabled}
          scanned={scanned}
          open={openKeys.has(keys[i])}
          onToggle={collapsible ? () => toggleList(keys[i]) : undefined}
          duplicateName={
            names[i] !== null && names.indexOf(names[i]) !== names.lastIndexOf(names[i])
          }
          onChange={(next) => onChange(lists.with(i, next))}
          onRemove={() => removeList(i)}
        />
      ))}

      {!disabled && (
        <Button
          data-testid="scan-config-neuron-ids-add-list"
          className="p-5 rounded-full text-primary-8 font-semibold bg-transparent self-end"
          onClick={addList}
        >
          Add a list
        </Button>
      )}
    </div>
  );
}
