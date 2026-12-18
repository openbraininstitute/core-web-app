import { Button } from 'antd';
import { isEqual } from 'es-toolkit';
import { get } from 'es-toolkit/compat';
import { useState } from 'react';

import IdListFrame from '@/features/scan-config/components/ui-elements/neuron-ids/id-list-frame';
import {
  freeNeuronIdListName,
  neuronIdListProblems,
  neuronIdsFieldPaths,
  neuronIdsIssue,
} from '@/features/scan-config/helpers';
import { useConfigValue, useReportIssue } from '@/features/scan-config/use-config-store';

import type { ConfigSchema, TNeuronIdList } from '@/features/scan-config/types';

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
  const problems = neuronIdListProblems(lists);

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
          removable={lists.length > 1}
          problems={problems[i]}
          defaultName={freeNeuronIdListName(lists, i)}
          onChange={(next) => onChange(lists.with(i, next))}
          onRemove={() => removeList(i)}
        />
      ))}

      {!disabled && (
        <Button
          data-testid="scan-config-neuron-ids-add-list"
          className="p-5 rounded-full text-primary-8 font-semibold bg-transparent self-end"
          onClick={() =>
            onChange([...lists, { name: freeNeuronIdListName(lists, lists.length), elements: [] }])
          }
        >
          Add a list
        </Button>
      )}
    </div>
  );
}

function NeuronIdsCheck({
  section,
  entry,
  field,
}: {
  section: string;
  entry: string;
  field: string;
}) {
  const issue = useConfigValue((config) => neuronIdsIssue(get(config, [section, entry, field])));
  useReportIssue(`/${section}/${entry}/${field}`, issue);
  return null;
}

/** Reports the ID lists that cannot run, whichever block is open, so they block Generate. */
export function NeuronIdsChecks({ schema }: { schema: ConfigSchema }) {
  const paths = useConfigValue((config) => neuronIdsFieldPaths(schema, config), isEqual);
  return (
    <>
      {paths.map(([section, entry, field]) => (
        <NeuronIdsCheck
          key={JSON.stringify([section, entry, field])}
          section={section}
          entry={entry}
          field={field}
        />
      ))}
    </>
  );
}
