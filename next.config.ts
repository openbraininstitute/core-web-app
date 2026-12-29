import { type SentryBuildOptions, withSentryConfig } from '@sentry/nextjs/config';

import { MediaSource } from './src/features/media/constants';

import type { NextConfig } from 'next/dist/types';

const appVersion = process.env.APP_VERSION;

const isPreviewBuild = !!(process.env.AWS_APP_ID || process.env.AWS_AMPLIFY_BUILD);

const LANDING_CACHE_CONTROL = 'public, s-maxage=60, stale-while-revalidate=3600';
const UNHASHED_MEDIA_CACHE_CONTROL = 'public, max-age=86400';

const SentryOptions: SentryBuildOptions = {
  // For all available options, see:
  // https://www.npmjs.com/package/@sentry/webpack-plugin#options

  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PRJ,

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  // For all available options, see:
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

  // Upload a larger set of source maps for prettier stack traces (increases build time)
  widenClientFileUpload: true,

  // Automatically tree-shake Sentry logger statements to reduce bundle size
  release: {
    name: appVersion,
  },
};

const config: NextConfig = {
  env: {
    APP_BUILD_TIME: new Date().toISOString(),
    MEDIA_SOURCE: isPreviewBuild ? MediaSource.Preview : MediaSource.Production,
  },
  productionBrowserSourceMaps: !isPreviewBuild,
  experimental: {
    // instant-navigation checks (dev only) run on the segments that opt in with `instant`, as each
    // route is moved to a static shell, instead of flagging every route that reads the session
    instantInsights: { validationLevel: 'manual-warning' },
    turbopackFileSystemCacheForDev: true,
    serverSourceMaps: !isPreviewBuild,
  },
  reactCompiler: true,
  turbopack: {
    rules: {
      // Markdown imported with `?raw` is its text (the Learn glossary's import.meta.glob)
      '*.md': { condition: { query: '?raw' }, type: 'raw' },
      '*.groq': {
        loaders: ['raw-loader'],
        as: '*.js',
      },
      '*.vert': {
        loaders: ['raw-loader'],
        as: '*.js',
      },
      '*.frag': {
        loaders: ['raw-loader'],
        as: '*.js',
      },
      mp4: {
        loaders: ['file-loader'],
        as: 'asset',
      },
      pdf: {
        loaders: ['file-loader'],
        as: 'asset',
      },
    },

    // This is required by react-pdf module. See https://www.npmjs.com/package/react-pdf
    resolveAlias: {
      canvas: './empty-module.ts',
      // Draco's Emscripten glue (lazy mesh export) requires fs, but only under Node.
      fs: { browser: './empty-module.ts' },
    },
  },
  devIndicators: process.env.NEXT_PUBLIC_NEXT_DEVTOOLS_POSITION
    ? {
        position:
          (process.env.NEXT_PUBLIC_NEXT_DEVTOOLS_POSITION as Exclude<
            NextConfig['devIndicators'],
            false | undefined
          >['position']) ?? 'top-right',
      }
    : false,
  reactStrictMode: true,
  compress: false,
  output: 'standalone',
  cacheComponents: true,
  // today's prefetching kept while routes move to static shells one at a time (Next's adoption guide)
  partialPrefetching: false,
  serverExternalPackages: [
    '@sentry/nextjs',
    '@opentelemetry/instrumentation',
    'require-in-the-middle',
  ],
  transpilePackages: ['jotai-devtools'],
  typescript: {
    ignoreBuildErrors: true,
  },
  logging: {
    fetches: {
      fullUrl: true,
      hmrRefreshes: true,
    },
  },
  images: {
    loader: 'default',
    maximumDiskCacheSize: 8 * 1024 ** 3,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'staging.openbraininstitute.org',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'media.openbraininstitute.org',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'cdn.sanity.io',
        port: '',
        pathname: '/images/**',
      },
      {
        protocol: 'https',
        hostname: 'openbluebrain.s3.us-west-2.amazonaws.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  async headers() {
    const cacheHeader = [{ key: 'Cache-Control', value: LANDING_CACHE_CONTROL }];
    return [
      // Imported media filenames include a content hash: new versions get new URLs.
      {
        source: '/static/website-media/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/static/website-optimized/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      // These names carry no content hash, so a day and not immutable.
      {
        source: '/static/:folder(landing-v1|hexa-tiles|chapter-frame)/:path*',
        headers: [{ key: 'Cache-Control', value: UNHASHED_MEDIA_CACHE_CONTROL }],
      },
      {
        source: '/images/start/:path*',
        headers: [{ key: 'Cache-Control', value: UNHASHED_MEDIA_CACHE_CONTROL }],
      },
      {
        source: '/summer-school-2026/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
      },
      { source: '/', headers: cacheHeader },
      // Single-segment public landing pages (excluding `/app/*`, `/api/*` and the per-request `/env.js`).
      // `[^/]+` keeps the match to one segment so nested routes don't pick this up.
      { source: '/:segment((?!app|api|env\\.js$)[^/]+)', headers: cacheHeader },
    ];
  },
  async redirects() {
    return [
      {
        source: '/:page(home|coming-soon|releasing-soon|resources|notebooks|sfn-2025)',
        destination: '/',
        permanent: true,
      },
      {
        source: '/:page(gallery|showcases)/:path*',
        destination: '/',
        permanent: true,
      },
      {
        source: '/app/virtual-lab',
        destination: `/app/virtual-lab/sync`,
        permanent: false,
      },
      {
        source: '/app/virtual-lab/lab/:path*',
        destination: `/app/virtual-lab/sync`,
        permanent: false,
      },
      // notebooks: legacy URLs after the path-scope -> ?scope and slug -> extended-type restructure
      {
        source: '/app/virtual-lab/:vlabId/:projectId/notebooks',
        destination:
          '/app/virtual-lab/:vlabId/:projectId/notebooks/browse/analysis-notebook-template',
        permanent: false,
      },
      {
        source: '/app/virtual-lab/:vlabId/:projectId/notebooks/public',
        destination:
          '/app/virtual-lab/:vlabId/:projectId/notebooks/browse/analysis-notebook-template',
        permanent: false,
      },
      {
        source: '/app/virtual-lab/:vlabId/:projectId/notebooks/private',
        destination:
          '/app/virtual-lab/:vlabId/:projectId/notebooks/browse/analysis-notebook-template',
        permanent: false,
      },
      {
        source: '/app/virtual-lab/:vlabId/:projectId/data/view/:type/:id',
        destination: '/app/virtual-lab/:vlabId/:projectId/data/view/:type/:id/overview',
        permanent: false,
      },
      // Morphologies and EM cell meshes had a Mesh viewer tab, which the Overview now shows.
      {
        source:
          '/app/virtual-lab/:vlabId/:projectId/:area(data|workflows)/view/:type/:id/mesh-viewer',
        destination: '/app/virtual-lab/:vlabId/:projectId/:area/view/:type/:id/overview',
        permanent: false,
      },
      {
        source: '/static/coming-soon/index.html',
        destination: '/',
        permanent: false,
      },
    ];
  },
};

export default function generateConfig() {
  /*
    The build with Sentry/sourcemaps is hitting 220 MB limit in AWS Amplify,
    see https://docs.aws.amazon.com/amplify/latest/userguide/troubleshooting-SSR.html#build-output-too-large.

    TODO: Enable Sentry once there is a solution.
  */
  return isPreviewBuild ? config : withSentryConfig(config, SentryOptions);
}
