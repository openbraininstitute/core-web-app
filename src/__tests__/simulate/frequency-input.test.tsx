import { fireEvent, render, screen } from '@testing-library/react';
import { Form } from 'antd';
import { Provider } from 'jotai';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FrequencyFormItem } from '@/ui/segments/workflows/simulate/single-neuron/single-neuron-synaptome/item/frequency-input';

const NONE = -1;
const INDEX = 0;
const onChange = vi.fn();

let sessions = 0;

beforeEach(() => {
  sessions += 1;
  onChange.mockReset();
});

const ui = (varyingInput: number) => (
  <Provider>
    <Form>
      <FrequencyFormItem
        index={INDEX}
        formName="synapses"
        sessionId={`frequency-${sessions}`}
        simIndexWithVariableFrequency={varyingInput}
        onChange={onChange}
      />
    </Form>
  </Provider>
);
const lastFrequency = () => onChange.mock.lastCall?.[0];
const change = (newValue: unknown) => ({ id: INDEX, key: 'frequency', newValue });
const type = (placeholder: string, value: string) =>
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });

describe('FrequencyFormItem', () => {
  it('takes one frequency until steps are turned on', () => {
    render(ui(NONE));
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '7' } });

    expect(lastFrequency()).toEqual(change(7));
  });

  it('turns into a range of frequencies and back', () => {
    render(ui(NONE));

    fireEvent.click(screen.getByRole('switch'));
    expect(lastFrequency()).toEqual(change([5, 12.5, 20]));

    fireEvent.click(screen.getByRole('switch'));
    expect(lastFrequency()).toEqual(change(20));
    expect(screen.queryByPlaceholderText('start')).toBeNull();
  });

  it('spreads the frequencies over the typed range', () => {
    render(ui(NONE));
    fireEvent.click(screen.getByRole('switch'));
    type('start', '0');
    type('end', '30');
    type('step size', '4');

    expect(lastFrequency()).toEqual(change([0, 10, 20, 30]));
  });

  it('goes back to one frequency when another input takes the steps', () => {
    const { rerender } = render(ui(NONE));
    fireEvent.click(screen.getByRole('switch'));
    rerender(ui(INDEX + 1));

    expect(lastFrequency()).toEqual(change(20));
    expect(screen.getByRole('switch')).toBeDisabled();
    expect(screen.getByText('Stepper already assigned')).toBeInTheDocument();
  });
});
