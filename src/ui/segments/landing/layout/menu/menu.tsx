'use client';

import Link from 'next/link';

import ObiLogo from '@/components/logo/obi-logo';
import { ID_MENU } from '@/ui/segments/landing/constants';
import { cn } from '@/utils/css-class';

import { FindOutMore } from '../find-out-more';

import pills from '../../cta-pill.module.css';
import compact from '../compact-header.module.css';

/** Frosted-glass top navigation shared by the information pages. */
export default function Menu({ className }: { className?: string }) {
  return (
    <header
      id={ID_MENU}
      data-testid="site-header"
      className={cn(
        'fixed inset-x-0 top-0 z-[999] flex items-start justify-between bg-white/70 backdrop-blur-md backdrop-saturate-150 px-[clamp(20px,3vw,40px)] pt-[22px] pb-[10px] max-sm:px-[16px] max-sm:pt-[14px]',
        compact.header,
        className
      )}
    >
      <Link
        href="/"
        aria-label="Open Brain Institute"
        className="inline-flex min-h-[44px] shrink-0 items-center"
      >
        <ObiLogo className="block h-[clamp(44px,5vh,56px)] w-auto text-[#002766] max-sm:h-[38px]" />
      </Link>
      <div className="flex items-center gap-[20px] max-sm:gap-[10px]">
        <FindOutMore />
        <Link
          href="/app/virtual-lab"
          data-testid="header-go-to-platform"
          data-header-platform
          className={cn(pills.pill, pills.header)}
        >
          <span className="sm:hidden">Enter platform</span>
          <span className="max-sm:hidden">Enter the platform</span>
        </Link>
      </div>
    </header>
  );
}
