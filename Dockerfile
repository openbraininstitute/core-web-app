# syntax=docker/dockerfile:1
# Layers go from rarely changed to often changed, so an edit only rebuilds the layers after it.

FROM node:24-alpine AS deps
# Check https://github.com/nodejs/docker-node/tree/b4117f9333da4138b03a546ec926ef50a31506c3#nodealpine
# to understand why libc6-compat might be needed.
RUN apk add --no-cache libc6-compat
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@11 --activate

# Only the manifests: a source edit keeps this layer. The store cache mount keeps downloaded
# packages when the lockfile does change, so only new or changed packages are fetched.
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
  pnpm install --frozen-lockfile --store-dir /pnpm/store


# Builds on top of deps instead of copying node_modules into a second layer.
FROM deps AS builder
COPY . .
RUN --mount=type=cache,id=next,target=/app/.next/cache \
  npm run build


FROM node:24-alpine AS runner
ENV NODE_ENV=production
ENV PORT=8000
WORKDIR /app

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# The standalone output has no .next/cache, and Next writes its caches there as nextjs
RUN mkdir -p .next/cache && chown nextjs:nodejs .next/cache

USER nextjs
EXPOSE 8000

# Last: the version changes on every release, and every layer after an ARG/ENV change rebuilds.
ARG APP_VERSION
ENV APP_VERSION=${APP_VERSION}

CMD ["node", "server.js"]
