import { act, render, screen } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LocalizedText } from '@/ui/molecules/localized-text';

describe('LocalizedText', () => {
  afterEach(() => document.body.replaceChildren());

  it('replaces the text of the server with the one of the browser, without an error', async () => {
    const container = document.body.appendChild(document.createElement('div'));
    container.innerHTML = renderToString(<LocalizedText>Oct 1, 2026</LocalizedText>);
    expect(container).toHaveTextContent('Oct 1, 2026');

    const onRecoverableError = vi.fn();
    const page = <LocalizedText>2 oct. 2026</LocalizedText>;
    const root = await act(async () => hydrateRoot(container, page, { onRecoverableError }));

    expect(container.textContent).toBe('2 oct. 2026');
    expect(onRecoverableError).not.toHaveBeenCalled();
    await act(async () => root.unmount());
  });

  it('is one element, with its own class and test id', () => {
    render(
      <LocalizedText className="text-xs" data-testid="count">
        1,234 results
      </LocalizedText>
    );

    expect(screen.getByText('1,234 results')).toBe(screen.getByTestId('count'));
    expect(screen.getByTestId('count')).toHaveClass('text-xs');
  });
});
