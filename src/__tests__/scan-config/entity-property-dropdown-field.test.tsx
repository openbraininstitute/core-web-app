/**
 * A scan parameter is any field saved as a list, so one chosen node set saved as `['hex0']` makes
 * ObiOne treat the campaign as a scan and name the circuit after its coordinate.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { FIELD_REGISTRY } from '@/features/scan-config/components/ui-elements/registry';
import { scanConfigHeldTestId } from '@/features/scan-config/components/utils';
import { ScanConfigUIElementDict } from '@/features/scan-config/types';

import type { TSchemaMappingConfiguration } from '@/features/scan-config/components/hooks/schema';
import type { TFieldProps } from '@/features/scan-config/components/ui-elements/registry';

const Field = FIELD_REGISTRY[ScanConfigUIElementDict.EntityPropertyDropdown] as React.ComponentType<
  TFieldProps<never>
>;

const MULTIPLE_SCHEMA = {
  ui_element: ScanConfigUIElementDict.EntityPropertyDropdown,
  property: 'NodeSet',
  anyOf: [
    { type: 'string', minLength: 1 },
    { type: 'array', items: { type: 'string', minLength: 1 } },
  ],
};

const SINGLE_SCHEMA = {
  ui_element: ScanConfigUIElementDict.EntityPropertyDropdown,
  property: 'NodeSet',
  type: 'string',
};

const MAPPING = {
  properties: { NodeSet: ['hex0', 'hex1', 'hex2'] },
} as unknown as TSchemaMappingConfiguration;

function renderField(paramSchema: object, value: TFieldProps['value']) {
  const setValue = vi.fn();
  render(
    <Field
      fieldKey="node_set"
      paramSchema={paramSchema as never}
      value={value}
      setValue={setValue}
      disabled={false}
      schema={{ properties: {} } as never}
      entity={{ id: 'circuit-1' } as never}
      schemaMappingConfig={MAPPING}
    />
  );
  return { setValue };
}

/** Feeds each saved value back into the field, as the config store does in the app. */
function renderStatefulField(paramSchema: object, initial: TFieldProps['value']) {
  const setValue = vi.fn();
  function StatefulField() {
    const [value, setHeld] = useState(initial);
    return (
      <Field
        fieldKey="node_set"
        paramSchema={paramSchema as never}
        value={value}
        setValue={(next) => {
          setValue(next);
          setHeld(next);
        }}
        disabled={false}
        schema={{ properties: {} } as never}
        entity={{ id: 'circuit-1' } as never}
        schemaMappingConfig={MAPPING}
      />
    );
  }
  render(<StatefulField />);
  return { setValue };
}

function pick(option: string) {
  fireEvent.mouseDown(within(screen.getByTestId('scan-config-control')).getByRole('combobox'));
  fireEvent.click(screen.getByTestId(`scan-config-option-${option}`));
}

describe('the entity property dropdown that accepts several values', () => {
  it('shows a value it holds as a plain string', () => {
    renderField(MULTIPLE_SCHEMA, 'hex0');

    expect(screen.getByTestId(scanConfigHeldTestId('hex0'))).toHaveTextContent('hex0');
  });

  it('saves a second value as a list, so a real scan still works', () => {
    const { setValue } = renderField(MULTIPLE_SCHEMA, 'hex0');

    pick('hex1');

    expect(setValue).toHaveBeenCalledWith(['hex0', 'hex1']);
  });

  it('saves a list of three as a list', () => {
    const { setValue } = renderField(MULTIPLE_SCHEMA, ['hex0', 'hex1']);

    pick('hex2');

    expect(setValue).toHaveBeenCalledWith(['hex0', 'hex1', 'hex2']);
  });

  it('saves the value left after a deselect as a plain string, not a list of one', () => {
    const { setValue } = renderField(MULTIPLE_SCHEMA, ['hex0', 'hex1']);

    pick('hex1');

    expect(setValue).toHaveBeenCalledTimes(1);
    expect(setValue).toHaveBeenCalledWith('hex0');
  });

  it('picks the first option for an empty field as a plain string', () => {
    const { setValue } = renderField(MULTIPLE_SCHEMA, null);

    expect(setValue).toHaveBeenCalledTimes(1);
    expect(setValue).toHaveBeenCalledWith('hex0');
  });

  it('puts the first option back when the last value is deselected, not the deselected one', () => {
    const { setValue } = renderStatefulField(MULTIPLE_SCHEMA, 'hex1');

    pick('hex1');

    expect(setValue.mock.calls).toEqual([[[]], ['hex0']]);
    expect(screen.getByTestId(scanConfigHeldTestId('hex0'))).toHaveTextContent('hex0');
    expect(screen.queryByTestId(scanConfigHeldTestId('hex1'))).toBeNull();
  });
});

describe('the entity property dropdown that accepts one value', () => {
  it('picks the first option for an empty field as a plain string', () => {
    const { setValue } = renderField(SINGLE_SCHEMA, null);

    expect(setValue).toHaveBeenCalledTimes(1);
    expect(setValue).toHaveBeenCalledWith('hex0');
  });

  it('saves a chosen value as a plain string', () => {
    const { setValue } = renderField(SINGLE_SCHEMA, 'hex0');

    pick('hex1');

    expect(setValue).toHaveBeenCalledWith('hex1');
  });
});
