import { act, render, renderHook, screen } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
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

  it('tells when the component is loaded', async () => {
    const load = vi.fn(async () => Greeting);
    const greeting = preloadable(load);
    const { result } = renderHook(() => greeting.useIsLoaded());
    expect(result.current).toBe(false);

    await act(async () => {});
    expect(result.current).toBe(true);

    expect(renderHook(() => greeting.useIsLoaded()).result.current).toBe(true);
    expect(load).toHaveBeenCalledOnce();
  });

  it('starts from what the server drew when it was loaded before', async () => {
    const greeting = preloadable(async () => Greeting);
    function Page() {
      return greeting.useIsLoaded() ? <greeting.Component name="Ada" /> : <p>Please wait</p>;
    }
    await greeting.preload();
    const container = document.createElement('div');
    container.innerHTML = renderToString(<Page />);
    expect(container).toHaveTextContent('Please wait');

    const onRecoverableError = vi.fn();
    const root = await act(async () => hydrateRoot(container, <Page />, { onRecoverableError }));

    expect(container).toHaveTextContent('Hello Ada');
    expect(onRecoverableError).not.toHaveBeenCalled();
    await act(async () => root.unmount());
  });

  it('tries again for the next part that needs it after a failed load', async () => {
    const load = vi
      .fn<() => Promise<typeof Greeting>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(Greeting);
    const greeting = preloadable(load);

    const first = renderHook(() => greeting.useIsLoaded());
    await act(async () => {});
    expect(first.result.current).toBe(false);

    renderHook(() => greeting.useIsLoaded());
    await act(async () => {});
    expect(first.result.current).toBe(true);
  });
});
