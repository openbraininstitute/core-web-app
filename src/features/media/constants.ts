export const MEDIA_ORIGIN = 'https://media.openbraininstitute.org';
export const MEDIA_LOCAL_PATH = '/media';
export const MEDIA_PREVIEW_FOLDER = 'preview';

/** Where a build reads media files: `public/media/`, the CDN's preview folder, or the CDN root. */
export const MediaSource = {
  Local: 'local',
  Preview: 'preview',
  Production: 'production',
} as const;
