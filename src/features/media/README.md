# Media

Images, videos and documents the app shows. `media.openbraininstitute.org` serves them, and the Docker image does not carry them.

## Add a file

1. Put it in `public/media/`, for example `public/media/learn/neuron.avif`. A name uses lowercase letters, digits, dots, dashes and underscores, and a file is 20 MB or smaller.
2. Run `pnpm media:manifest`. It writes the hash of the file to `manifest.json`. The pre-commit hook also runs it when you commit.
3. Use it:

   ```tsx
   import { mediaUrl } from '@/features/media/helpers';

   <img src={mediaUrl('learn/neuron.avif')} alt="A neuron" />;
   ```

4. Commit the file and `manifest.json` together.

Your editor flags a name that `manifest.json` does not list. CI does not type-check, so `mediaUrl` also throws for such a name, in `pnpm dev` too. A unit test fails when `manifest.json` and `public/media/` differ.

## Change a file

Replace it, run `pnpm media:manifest`, commit. The hash changes, so the URL changes and no cache keeps the old file.

## Where a file comes from

| Where               | URL                                                                     |
| ------------------- | ----------------------------------------------------------------------- |
| `pnpm dev`          | `/media/learn/neuron.avif`, read from `public/media/`                   |
| Amplify preview     | `https://media.openbraininstitute.org/preview/<hash>/learn/neuron.avif` |
| Staging, production | `https://media.openbraininstitute.org/<hash>/learn/neuron.avif`         |

The `Media` workflow uploads the new files when a pull request or `main` changes `public/media/`. A pull request writes to `preview/` only, and `main` writes to both, so a file reaches production only after review. The workflow does not overwrite a file. `next.config.ts` sets `MEDIA_SOURCE` to `preview` when it builds on Amplify.

A production build on your machine (`pnpm build && pnpm start`) reads the CDN root, so it shows a new file only after the pull request is merged to `main`.

## Add a file type

Add the extension and its content type to `ContentType` in `scripts/media/sync.mjs`.

## Setup

The storage account, the domain and the upload identity live in `media.tf` of `azure-terraform-network`. The workflow reads three repository variables: `MEDIA_UPLOAD_CLIENT_ID` (the `media_upload.client_id` Terraform output, for `main`), `MEDIA_PREVIEW_UPLOAD_CLIENT_ID` (`media_upload.preview_client_id`, for pull requests) and `AZURE_TENANT_ID`.
