import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Button } from '@/ui/molecules/button';
import { HoverPrefetchLink } from '@/ui/molecules/hover-prefetch-link';

import type { ComponentProps } from 'react';

vi.mock('next/link', () => ({
  default: ({ prefetch, href, ...props }: ComponentProps<'a'> & { prefetch?: boolean }) => (
    <a {...props} href={String(href)} data-prefetch={String(prefetch)}>
      {props.children}
    </a>
  ),
}));

const onIntent = vi.fn();
const link = () => screen.getByRole('link', { name: 'Data' });
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));

function show(props: Partial<ComponentProps<typeof HoverPrefetchLink>> = {}) {
  return render(
    <HoverPrefetchLink href="/data" onIntent={onIntent} {...props}>
      Data
    </HoverPrefetchLink>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  onIntent.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('HoverPrefetchLink', () => {
  it('loads its whole page once the pointer rests on it', () => {
    show({ prefetch: 'auto' });
    expect(link()).toHaveAttribute('data-prefetch', 'auto');

    fireEvent.mouseEnter(link());
    pass(64);
    expect(link()).toHaveAttribute('data-prefetch', 'auto');
    expect(onIntent).not.toHaveBeenCalled();

    pass(1);
    expect(link()).toHaveAttribute('data-prefetch', 'true');
    expect(onIntent).toHaveBeenCalledTimes(1);
  });

  it('can wait for the pointer with everything', () => {
    show({ onlyOnHover: true });
    expect(link()).toHaveAttribute('data-prefetch', 'false');

    fireEvent.mouseEnter(link());
    pass(65);
    expect(link()).toHaveAttribute('data-prefetch', 'true');

    fireEvent.mouseLeave(link());
    expect(link()).toHaveAttribute('data-prefetch', 'false');
  });

  it('loads nothing when the pointer only passes over it', () => {
    show();
    fireEvent.mouseEnter(link());
    pass(40);
    fireEvent.mouseLeave(link());
    pass(500);

    expect(link()).toHaveAttribute('data-prefetch', 'undefined');
    expect(onIntent).not.toHaveBeenCalled();
  });

  it('goes back to its own prefetch once the pointer has left', () => {
    show({ prefetch: 'auto' });
    fireEvent.mouseEnter(link());
    pass(65);
    fireEvent.mouseLeave(link());

    expect(link()).toHaveAttribute('data-prefetch', 'auto');
  });

  it('loads its whole page once the keyboard rests on it', () => {
    show();
    fireEvent.focus(link());
    pass(65);
    expect(link()).toHaveAttribute('data-prefetch', 'true');
    expect(onIntent).toHaveBeenCalledTimes(1);

    fireEvent.blur(link());
    expect(link()).toHaveAttribute('data-prefetch', 'undefined');
  });

  it('leaves the page to the click when a press comes first', () => {
    show();
    fireEvent.mouseEnter(link());
    pass(40);
    fireEvent.pointerDown(link());
    expect(onIntent).toHaveBeenCalledTimes(1);
    pass(500);

    expect(link()).toHaveAttribute('data-prefetch', 'undefined');
    expect(onIntent).toHaveBeenCalledTimes(1);
  });

  it('tells of its reader only once when a press follows the rest', () => {
    show();
    fireEvent.mouseEnter(link());
    pass(65);
    fireEvent.pointerDown(link());

    expect(onIntent).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['it opens a new tab', { target: '_blank' }, {}],
    ['its prefetch is off', { prefetch: false }, {}],
    ['its reader saves data', {}, { connection: { saveData: true } }],
  ])('loads nothing when %s', (_, props: Parameters<typeof show>[0], navigator) => {
    vi.stubGlobal('navigator', navigator);
    show(props);
    fireEvent.mouseEnter(link());
    pass(500);
    fireEvent.pointerDown(link());

    expect(link()).toHaveAttribute('data-prefetch', String(props?.prefetch));
    expect(onIntent).not.toHaveBeenCalled();
  });

  it('keeps the handlers and the look a parent gives it', () => {
    const onClick = vi.fn((event) => event.preventDefault());
    const onMouseEnter = vi.fn();
    render(
      <Button asChild data-testid="tab" onClick={onClick} onMouseEnter={onMouseEnter}>
        <HoverPrefetchLink href="/data" className="own" onIntent={onIntent}>
          Data
        </HoverPrefetchLink>
      </Button>
    );
    const tab = screen.getByTestId('tab');
    expect(tab).toHaveAttribute('href', '/data');
    expect(tab).toHaveClass('own', 'inline-flex');

    fireEvent.mouseEnter(tab);
    pass(65);
    fireEvent.click(tab);
    expect(onMouseEnter).toHaveBeenCalledTimes(1);
    expect(onIntent).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('loads nothing once it is gone', () => {
    const { unmount } = show();
    fireEvent.mouseEnter(link());
    unmount();
    pass(500);

    expect(onIntent).not.toHaveBeenCalled();
  });
});
