import 'server-only';

import '@ant-design/v5-patch-for-react-19';

import { DM_Serif_Text, Gabarito, Titillium_Web } from 'next/font/google';
import Script from 'next/script';
import { type ReactNode, Suspense } from 'react';

import MatomoAnalyticsConsent from '@/components/Matomo';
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

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html
      lang="en"
      className={`${titilliumWeb.variable} ${gabarito.variable} ${DMSerifText.variable}`}
    >
      <head>
        {/* Next loads beforeInteractive scripts before it requires any app module or hydrates */}
        <Script id="runtime-env" src="/env.js" strategy="beforeInteractive" />
      </head>
      <body>
        <div {...{ [APP_ROOT_ATTRIBUTE]: '' }} className="contents">
          <Suspense fallback={null}>{children}</Suspense>
        </div>
        <MatomoAnalyticsConsent />
      </body>
    </html>
  );
}
