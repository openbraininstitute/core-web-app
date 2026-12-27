import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { preloadable } from '@/utils/preloadable';

const Greeting = ({ name }: { name: string }) => <p>{`Hello ${name}`}</p>;

describe('preloadable', () => {
  it('loads the component the first time it is drawn', async () => {
    const load = vi.fn(async () => Greeting);
    const greeting = preloadable(load);
    expect(load).not.toHaveBeenCalled();

    render(<greeting.Component name="Ada" />);

    expect(await screen.findByText('Hello Ada')).toBeInTheDocument();
  });

  it('draws at once when it was preloaded', async () => {
    const greeting = preloadable(async () => Greeting);
    await greeting.preload();

    render(<greeting.Component name="Ada" />);

    expect(screen.getByText('Hello Ada')).toBeInTheDocument();
  });

  it('loads once for several preloads', async () => {
    const load = vi.fn(async () => Greeting);
    const greeting = preloadable(load);

    await greeting.preload();
    await greeting.preload();

    expect(load).toHaveBeenCalledOnce();
  });

  it('keeps a failed preload quiet and loads again when drawn', async () => {
    const load = vi
      .fn<() => Promise<typeof Greeting>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(Greeting);
    const greeting = preloadable(load);

    await expect(greeting.preload()).resolves.toBeUndefined();
    render(<greeting.Component name="Ada" />);

    expect(await screen.findByText('Hello Ada')).toBeInTheDocument();
  });
});
