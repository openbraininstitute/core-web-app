import { Button } from 'antd';
import { useState } from 'react';

import IdListFrame from '@/features/scan-config/components/ui-elements/neuron-ids/id-list-frame';
import { NEURON_ID_LISTS_COLLAPSE_AFTER } from '@/features/scan-config/constants';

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

  const keys = frameKeys(storedKeys, lists.length);
  const names = lists.map((list) => list.name);
  const repeatedNames = new Set(
    names.filter((name, i) => name !== '' && names.indexOf(name) !== i)
  );

  const removeList = (index: number) => {
    setKeys(keys.filter((_, i) => i !== index));
    onChange(lists.filter((_, i) => i !== index));
  };

  return (
    <div className="flex w-full flex-col gap-3">
      {lists.map((list, i) => (
        <IdListFrame
          key={keys[i]}
          list={list}
          index={i}
          disabled={disabled}
          scanned={lists.length > 1}
          collapsible={lists.length > NEURON_ID_LISTS_COLLAPSE_AFTER}
          duplicateName={repeatedNames.has(list.name)}
          onChange={(next) => onChange(lists.with(i, next))}
          onRemove={() => removeList(i)}
        />
      ))}

      {!disabled && (
        <Button
          data-testid="scan-config-neuron-ids-add-list"
          className="p-5 rounded-full text-primary-8 font-semibold bg-transparent self-end"
          onClick={() => onChange([...lists, { name: '', elements: [] }])}
        >
          Add a list
        </Button>
      )}
    </div>
  );
}
