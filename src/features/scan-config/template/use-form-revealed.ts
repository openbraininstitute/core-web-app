import { useState } from 'react';

/**
 * Whether the form is revealed. A change of selection reveals it, derived during render (the
 * "store the previous prop" pattern) instead of in an effect, so no frame shows it folded.
 */
export function useFormRevealed(selectedRootElement: string, selectedEntry: string) {
  const selection = `${selectedRootElement}/${selectedEntry}`;
  const [held, setHeld] = useState({ selection, revealed: false });
  const revealed = held.selection === selection ? held.revealed : true;
  const setRevealed = (next: boolean) => setHeld({ selection, revealed: next });
  return [revealed, setRevealed] as const;
}
