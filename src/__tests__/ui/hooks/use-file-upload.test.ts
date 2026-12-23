import { act, renderHook } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { messages } from '@/i18n/en/upload';
import { useFileUpload } from '@/ui/hooks/use-file-upload';

import type { FileUploadOptions } from '@/ui/hooks/use-file-upload';

const fileOf = (name: string) => new File([name], name);

function setup(options: FileUploadOptions) {
  const ends: Array<() => void> = [];
  const checked: string[] = [];
  const { result } = renderHook(() =>
    useFileUpload({
      ...options,
      async onFilesAdded(added, setState) {
        checked.push(...added.map(({ file }) => file.name));
        await new Promise<void>((resolve) => ends.push(resolve));
        setState((prev) => ({ ...prev, files: [...prev.files, ...added] }));
      },
    })
  );
  return {
    checked,
    add: (...files: File[]) => act(() => result.current[1].addFiles(files)),
    endCheck: () => act(async () => ends.shift()?.()),
    names: () => result.current[0].files.map(({ file }) => file.name),
    errors: () => result.current[0].errors,
    attachInput: (input: { value: string }) => {
      const { ref } = result.current[1].getInputProps();
      (ref as { current: unknown }).current = input;
    },
  };
}

beforeAll(() => {
  URL.createObjectURL = () => 'blob:test';
});
afterAll(() => {
  Reflect.deleteProperty(URL, 'createObjectURL');
});

describe('useFileUpload', () => {
  it.each([
    true,
    false,
  ])('refuses a file added while another is checked (multiple: %s)', async (multiple) => {
    const upload = setup({ multiple, maxFiles: 1 });

    upload.add(fileOf('first.swc'));
    upload.add(fileOf('second.swc'));

    expect(upload.checked).toEqual(['first.swc']);
    expect(upload.errors()).toEqual([messages.MaxFilesExceeded.replace('$$', '1')]);
    await upload.endCheck();
    expect(upload.names()).toEqual(['first.swc']);
  });

  it('empties the file input after a refusal, so the same file can be picked again', () => {
    const upload = setup({ multiple: false });
    const input = { value: '' };
    upload.attachInput(input);

    upload.add(fileOf('first.swc'));
    input.value = 'second.swc';
    upload.add(fileOf('second.swc'));

    expect(upload.errors()).toHaveLength(1);
    expect(input.value).toBe('');
  });

  it('replaces the file of a single upload once its check has ended', async () => {
    const upload = setup({ multiple: false });

    upload.add(fileOf('first.swc'));
    await upload.endCheck();
    upload.add(fileOf('second.swc'));
    await upload.endCheck();

    expect(upload.names()).toEqual(['second.swc']);
  });

  it('keeps the new files of a batch that also holds a duplicate', async () => {
    const upload = setup({ multiple: true, maxFiles: 3 });
    const first = fileOf('a.swc');

    upload.add(first);
    await upload.endCheck();
    upload.add(first, fileOf('b.swc'));
    await upload.endCheck();

    expect(upload.names()).toEqual(['a.swc', 'b.swc']);
  });
});
