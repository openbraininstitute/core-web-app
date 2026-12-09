'use client';

import { AntdRegistry } from '@ant-design/nextjs-registry';
import { App, ConfigProvider } from 'antd';
import { Provider as JotaiProvider } from 'jotai';
import { MotionConfig } from 'motion/react';
import { SessionProvider } from 'next-auth/react';
import { NuqsAdapter } from 'nuqs/adapters/next/app';

import { WorkspaceManagerProvider } from '@/api/workspace-manager/provider';
import { ProgressBarProvider } from '@/app/app/progress-provider';
import SessionStateProvider from '@/components/SessionStateProvider';
import ThemeProvider from '@/components/ThemeProvider';
import { type FeatureFlags, FlagsProvider } from '@/features/feature-flags';
import { QueryProvider } from '@/query-provider/client';
import { AtomProvider } from '@/state/state';
import commonAntdTheme from '@/theme/antd';
import { JotaiDevTools } from '@/utils/jotai-devtools';

import type { ReactNode } from 'react';
import type { SessionOrNull } from '@/hooks/session';

type ProvidersProps = {
  children: ReactNode;
  session: SessionOrNull;
  flags: FeatureFlags;
};

export function Providers({ children, session, flags }: ProvidersProps) {
  return (
    <MotionConfig reducedMotion="user">
      <ConfigProvider theme={commonAntdTheme}>
        <App>
          <AntdRegistry>
            <AtomProvider>
              <NuqsAdapter>
                <QueryProvider>
                  <WorkspaceManagerProvider accessToken={session?.accessToken}>
                    <JotaiProvider>
                      <JotaiDevTools />
                      <ThemeProvider>
                        <SessionProvider session={session} refetchInterval={2 * 60}>
                          <SessionStateProvider>
                            <FlagsProvider flags={flags}>
                              <ProgressBarProvider>{children}</ProgressBarProvider>
                            </FlagsProvider>
                          </SessionStateProvider>
                        </SessionProvider>
                      </ThemeProvider>
                    </JotaiProvider>
                  </WorkspaceManagerProvider>
                </QueryProvider>
              </NuqsAdapter>
            </AtomProvider>
          </AntdRegistry>
        </App>
      </ConfigProvider>
    </MotionConfig>
  );
}

export default Providers;
