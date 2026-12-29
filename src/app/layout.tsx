import 'server-only';
import { cn } from '@/utils/css-class';

import '@ant-design/v5-patch-for-react-19';

import { DM_Serif_Text, Gabarito, Titillium_Web } from 'next/font/google';
import { connection } from 'next/server';
import { type ReactNode, Suspense } from 'react';

import MatomoAnalyticsConsent from '@/components/Matomo';
import { ConfigProvider, getClientEnvInjectionConfig } from '@/config';
import { APP_ROOT_ATTRIBUTE } from '@/hooks/app-root-attribute';

import '@/styles/globals.css';

const titilliumWeb = Titillium_Web({
  weight: ['300', '400', '600', '700'],
  subsets: ['latin'],
  variable: '--font-titillium-web',
});

const gabarito = Gabarito({
  weight: ['400', '600', '800'],
  subsets: ['latin'],
  variable: '--font-gabarito',
});

const DMSerifText = DM_Serif_Text({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-DMSerifText',
});

type RootLayoutProps = {
  children: ReactNode;
};

/** Allowed to block: the config script needs the request-time environment (one image runs in every deployment). */
export const instant = false;

export default async function RootLayout({ children }: RootLayoutProps) {
  await connection();
  const config = getClientEnvInjectionConfig();

  return (
    <html lang="en" className={cn(titilliumWeb.variable, gabarito.variable, DMSerifText.variable)}>
      <head>
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: <false positive>
          dangerouslySetInnerHTML={{
            __html: `window.__ENV__=${JSON.stringify(config)};`,
          }}
        />
      </head>
      <body>
        <ConfigProvider config={config}>
          <div {...{ [APP_ROOT_ATTRIBUTE]: '' }} className="contents">
            <Suspense fallback={null}>{children}</Suspense>
          </div>
          <MatomoAnalyticsConsent />
        </ConfigProvider>
      </body>
    </html>
  );
}
