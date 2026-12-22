import type { MediaSource } from '@/features/media/constants';
import type manifest from '@/features/media/manifest.json';

export type TMediaName = keyof typeof manifest;
export type TMediaSource = (typeof MediaSource)[keyof typeof MediaSource];
