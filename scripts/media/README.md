# Media sync

`sync.mjs` connects the files in `public/media/` to the blob container behind `media.openbraininstitute.org`. It has three commands.

To add or change a media file, follow [`src/features/media/README.md`](../../src/features/media/README.md). This page describes the script.

## `manifest`

```bash
pnpm media:manifest
```

Reads each file in `public/media/` and writes `src/features/media/manifest.json`: the file name, and the first 16 characters of its SHA-256 hash.

```json
{
  "learn/neuron.avif": "3e23e8160039594a"
}
```

The pre-commit hook (`pre-commit.sh`, run by `lefthook.yml`) runs it and stages `manifest.json` when a commit adds, changes or deletes a file in `public/media/`. The hook stops when `public/media/` also has untracked or unstaged files, because the manifest would list files the commit does not have. A unit test fails when the committed manifest and the folder differ, which catches a commit made without the hook.

## `upload` and `upload-preview`

```bash
MEDIA_STORAGE_ACCOUNT=obicorewebmedia MEDIA_CONTAINER=media node scripts/media/sync.mjs upload
```

The `Media` workflow runs them. You do not need to run them yourself.

| Command          | Run by                                    | Writes                                      |
| ---------------- | ----------------------------------------- | ------------------------------------------- |
| `upload`         | a push to `main`, or a manual run on main | `<hash>/<name>` and `preview/<hash>/<name>` |
| `upload-preview` | a pull request                            | `preview/<hash>/<name>` only                |

Production and staging read the root, so only reviewed files from `main` reach them. Preview builds read `preview/`, which holds every file of `main` plus the files of open pull requests. A pull request signs in as its own identity, and an Azure role condition lets it write under `preview/` only. The `main` identity accepts only tokens from `main`, so a pull request that edits the workflow still cannot sign in as it.

1. It hashes the files in `public/media/` again. It does not read `manifest.json`.
2. It lists the blobs in the container, one request.
3. It uploads each file the container does not have, with its content type and a one-year `immutable` cache header.

It does not overwrite a blob and it does not delete one, also not in `preview/`: every preview build reads the same copies there. A changed file gets a new hash, so it becomes a new blob, and the old blob stays for the deployments that still point to it.

With an empty `public/media/` it stops before it calls Azure.

Runs of different branches can upload the same file at the same time. The slower one gets `BlobAlreadyExists` from Azure and counts the file as already there.

| Needs                   | Value                                                            |
| ----------------------- | ---------------------------------------------------------------- |
| `MEDIA_STORAGE_ACCOUNT` | Name of the storage account                                      |
| `MEDIA_CONTAINER`       | Name of the blob container                                       |
| `az`                    | Signed in, with `Storage Blob Data Contributor` on the container |

## File names

A name is the path under `public/media/`. Each part starts with a lowercase letter or a digit, then lowercase letters, digits, dots, dashes and underscores. `learn/neuron-01.avif` passes. `Learn/Neuron 01.avif` does not.

The script skips a file whose name starts with a dot, such as `.DS_Store`.

A file must be 20 MB or smaller. Compress a bigger video or image before you add it.

The extension must be in `ContentType` at the top of the script, because the blob needs a content type. To allow a new file type, add its extension and content type there.

## Errors

Both commands stop at the first error and exit with a non-zero code.

| Message                                                               | Fix                                                                  |
| --------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `<name>: use lowercase letters, digits, dots, dashes and underscores` | Rename the file                                                      |
| `<name>: add ".ext" to ContentType in scripts/media/sync.mjs`         | Add the extension to `ContentType`                                   |
| `<name>: larger than 20 MB, compress it first`                        | Compress the file                                                    |
| `<path>: changed during the upload, run it again`                     | Run the command again                                                |
| `MEDIA_STORAGE_ACCOUNT is not set`                                    | Set the variable, same for `MEDIA_CONTAINER`                         |
| `usage: node scripts/media/sync.mjs manifest\|upload\|upload-preview` | Pass one of the three commands                                       |
| An error from `az`                                                    | Check the sign-in and the role, then run again                       |
| `public/media has changes that are not staged: ...` (hook)            | Stage or stash the other files in `public/media/`, then commit again |

A second `upload` run is safe after a failure: it skips the blobs the first run uploaded.
