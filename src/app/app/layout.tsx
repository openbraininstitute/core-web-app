import { type ReactNode, Suspense } from 'react';

import { Providers } from '@/app/app/providers';
import { auth } from '@/auth';
import { getAllFlags } from '@/features/feature-flags';
import { AppOnboardingProvider } from '@/ui/segments/app-setup/discover-app';

type RootLayoutProps = {
  children: ReactNode;
};

export default function AppLayout({ children }: RootLayoutProps) {
  return (
    <Providers session={auth()} flags={getAllFlags()}>
      <AppOnboardingProvider>
        <Suspense fallback={null}>{children}</Suspense>
      </AppOnboardingProvider>
    </Providers>
  );
}
