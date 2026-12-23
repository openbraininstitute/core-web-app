import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { messages } from '@/i18n/en/upload';
import { AssetUpload } from '@/ui/segments/contribute/shared/components/asset-upload';

beforeAll(() => {
  URL.createObjectURL = () => 'blob:test';
});
afterAll(() => {
  Reflect.deleteProperty(URL, 'createObjectURL');
});

it('still says a second file was refused once the check of the first one ends', async () => {
  let endCheck: (error: string | null) => void = () => {};
  const { container } = render(
    <AssetUpload onValidateFile={() => new Promise((resolve) => (endCheck = resolve))} />
  );
  const drop = (name: string) =>
    fireEvent.drop(container.querySelector('label') as HTMLLabelElement, {
      dataTransfer: { files: [new File([name], name)] },
    });

  drop('first.nwb');
  drop('second.nwb');
  await act(async () => endCheck(null));

  expect(screen.getByText('first.nwb')).toBeDefined();
  expect(screen.queryByText('second.nwb')).toBeNull();
  expect(screen.getByText(messages.MaxFilesExceeded.replace('$$', '1'))).toBeDefined();
});
