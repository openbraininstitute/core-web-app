'use client';

import { useServerInsertedHTML } from 'next/navigation';
import { createContext, type ReactNode, useContext, useRef } from 'react';

import type { ClientConfig } from '@/config/schema';

const ConfigContext = createContext<ClientConfig | null>(null);

interface ConfigProviderProps {
  config: ClientConfig;
  children: ReactNode;
}

/** Writes `window.__ENV__` into every document the server sends, Next's error document included. */
export function ConfigProvider({ config, children }: ConfigProviderProps) {
  const isWritten = useRef(false);

  useServerInsertedHTML(() => {
    if (isWritten.current) return null;
    isWritten.current = true;
    return (
      <script
        // biome-ignore lint/security/noDangerouslySetInnerHtml: <false positive>
        dangerouslySetInnerHTML={{ __html: `window.__ENV__=${JSON.stringify(config)};` }}
      />
    );
  });

  return <ConfigContext.Provider value={config}>{children}</ConfigContext.Provider>;
}

export function useConfig(): ClientConfig {
  const config = useContext(ConfigContext);
  if (!config) {
    throw new Error('useConfig must be used within a ConfigProvider');
  }
  return config;
}
