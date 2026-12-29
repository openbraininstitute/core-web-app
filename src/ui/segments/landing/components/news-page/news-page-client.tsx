'use client';

import { PortableText } from 'next-sanity';

import { geistFont } from '@/ui/segments/landing/geist-font';
import Menu from '@/ui/segments/landing/layout/menu/menu';
import { classNames } from '@/util/utils';

import HeaderNews from './header-news';
import ButtonComponent from './portable-text/button-component';
import NewsImage from './portable-text/news-image';

import type { ContentForNewsItem } from '@/services/sanity/api/get-news-item';
import type { TButtonType } from './constants';

import styles from './single-news-page.module.css';

type NewsPageProps = {
  className?: string;
  newsItem: ContentForNewsItem;
};

export type FullScreenImageValue = {
  image: string;
  caption?: string;
  altText: string;
  [key: string]: any;
};
export type ButtonBlockValue = {
  [key: string]: any;
  label: string;
  buttonType: TButtonType;
  link: string;
  file: string;
  image: string;
};

const portableTextComponents = {
  types: {
    fullScreenImage: ({ value }: { value: FullScreenImageValue }) => (
      <NewsImage value={value} defaultAlt="Full Screen Image" />
    ),
    image: ({ value }: { value: FullScreenImageValue }) => (
      <NewsImage value={value} defaultAlt="Simple Image" />
    ),
    buttonComponent: ({ value }: { value: ButtonBlockValue }) => <ButtonComponent value={value} />,
  },
};

export default function NewsPageClient({ className, newsItem }: NewsPageProps) {
  return (
    <div className={classNames(className, geistFont, styles.pageContent)}>
      <Menu />
      <HeaderNews content={newsItem} />
      <div className={styles.content}>
        <PortableText value={newsItem.articleContent} components={portableTextComponents} />
      </div>
    </div>
  );
}
