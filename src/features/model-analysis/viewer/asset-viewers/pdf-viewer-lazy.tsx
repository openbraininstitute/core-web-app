'use client';

import { Skeleton } from 'antd';
import dynamic from 'next/dynamic';

/**
 * `PDFViewer` in a file of its own, with a skeleton of the same size in its place while it loads.
 */
export const PDFViewer = dynamic(
  () => import('@/features/model-analysis/viewer/asset-viewers/pdf-viewer'),
  {
    ssr: false,
    loading: () => <Skeleton.Image active style={{ width: '478.25px', height: '286.945px' }} />,
  }
);
