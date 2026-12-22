import { createContext, useContext } from 'react';

import type { TJupyterHubSessions } from '@/features/notebooks/types';

export const JupyterHubContext = createContext<TJupyterHubSessions | null>(null);

/** The notebooks layout's JupyterHub session state, kept across the Notebooks and Results tabs. */
export function useJupyterHubContext() {
  return useContext(JupyterHubContext);
}
