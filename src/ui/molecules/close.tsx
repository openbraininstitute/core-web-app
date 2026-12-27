'use client';

import { CloseOutlined } from '@ant-design/icons';

import { type TViewVariant, ViewVariant } from '@/constants';
import { HoverPrefetchLink } from '@/ui/molecules/hover-prefetch-link';
import { cn } from '@/utils/css-class';

export default function Close({
  href,
  className,
  variant = ViewVariant.Light,
}: {
  href: string;
  className?: string;
  variant?: TViewVariant;
}) {
  return (
    <HoverPrefetchLink
      href={href}
      data-testid="data-view-close"
      className={cn(
        'flex items-center justify-center rounded-full p-2',
        variant === ViewVariant.Default
          ? 'text-white hover:bg-white/20 hover:text-white'
          : 'text-neutral-5 hover:bg-white hover:text-primary-6 hover:shadow-bnb',
        className
      )}
      title="Close"
    >
      <CloseOutlined />
    </HoverPrefetchLink>
  );
}
