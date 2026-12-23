import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Form } from 'antd';
import { describe, expect, it, vi } from 'vitest';

import { Setup as CellMorphologySetup } from '@/ui/segments/contribute/cell-morphology/steps/setup';
import { Setup as ElectricalCellRecordingSetup } from '@/ui/segments/contribute/electrical-cell-recording/steps/setup';

vi.mock('@/ui/segments/contribute/shared/components/brain-region-selector', () => ({
  BrainRegionSelector: () => null,
}));

const MESSAGE = 'All coordinates (x, y, z) are required if one is provided';

describe.each([
  ['cell morphology', CellMorphologySetup],
  ['electrical cell recording', ElectricalCellRecordingSetup],
])('%s setup location fields', (_name, Setup) => {
  it('clears the missing coordinate errors once the location is empty again', async () => {
    render(
      <Form>
        <Setup />
      </Form>
    );
    const x = screen.getByPlaceholderText('X (microns)');

    fireEvent.change(x, { target: { value: '5' } });
    fireEvent.blur(screen.getByPlaceholderText('Y (microns)'));
    fireEvent.blur(screen.getByPlaceholderText('Z (microns)'));
    await waitFor(() => expect(screen.getAllByText(MESSAGE)).toHaveLength(2));

    fireEvent.change(x, { target: { value: '' } });
    await waitFor(() => expect(screen.queryAllByText(MESSAGE)).toHaveLength(0));
  });
});
