#!/bin/sh
set -e

git diff --cached --quiet -- public/media && exit 0

if ! git diff --quiet -- public/media || [ -n "$(git ls-files --others --exclude-standard -- public/media)" ]; then
  echo "public/media has changes that are not staged: stage or stash them, then commit again" >&2
  exit 1
fi

pnpm media:manifest
git add src/features/media/manifest.json
