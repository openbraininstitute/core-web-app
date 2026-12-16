'use client';

import { RiArrowDownSLine, RiMenuLine } from '@remixicon/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/ui/molecules/dropdown-menu';
import { MENU_ITEMS, SECTIONS } from '@/ui/segments/landing/constants';
import { geistFont } from '@/ui/segments/landing/geist-font';
import { informationFont } from '@/ui/segments/landing/information-font';
import { cn } from '@/utils/css-class';

import compact from './compact-header.module.css';

const headerLabel = 'text-[14px] leading-[18px] font-semibold whitespace-nowrap';

/**
 * All the site's pages as one menu in the top bar, under the headings of its own menu; on a phone, where its words do
 * not fit beside the logo and the way in, by its mark alone. Not modal: the page goes on scrolling under it.
 */
export function FindOutMore({
  shown = true,
  informationTypography = false,
  onHome,
}: {
  shown?: boolean;
  informationTypography?: boolean;
  onHome?: () => void;
}) {
  const pathname = usePathname();
  const informationPage =
    informationTypography ||
    SECTIONS.some(
      (page) =>
        page.slug !== '/' && (pathname === page.slug || pathname.startsWith(`${page.slug}/`))
    );
  return (
    <div
      aria-hidden={!shown}
      inert={!shown || undefined}
      className={cn(
        'flex items-center gap-5 transition-opacity duration-500',
        shown ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      )}
    >
      {[
        ...(pathname === '/' ? [] : [{ label: 'Home', href: '/' }]),
        { label: 'Features', href: '/features' },
        { label: 'Pricing', href: '/pricing' },
      ].map(({ label, href }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              headerLabel,
              compact.shortcut,
              'hidden hover:underline md:inline-flex',
              'text-primary-9',
              active && 'underline underline-offset-4'
            )}
          >
            {label}
          </Link>
        );
      })}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          aria-label="Find out more"
          className={cn(
            headerLabel,
            compact.menuTrigger,
            'group text-primary-9 flex items-center gap-[4px] transition-opacity duration-300 hover:opacity-60 max-sm:-m-[9px] max-sm:p-[9px]'
          )}
        >
          <RiMenuLine className={cn('size-[26px] sm:hidden', compact.menuIcon)} />
          <span className={cn('max-sm:hidden', compact.menuWords)}>Find out more</span>
          <RiArrowDownSLine
            className={cn(
              'size-[18px] transition-transform duration-200 group-data-[state=open]:rotate-180 max-sm:hidden',
              compact.menuWords
            )}
          />
        </DropdownMenuTrigger>
        {/* Down clear of the way in, which it runs under. */}
        <DropdownMenuContent
          align="start"
          sideOffset={14}
          collisionPadding={12}
          className={cn(
            'border-neutral-1 z-[1000] w-44 rounded-xl bg-white p-1',
            geistFont,
            compact.menuContent
          )}
          style={{
            fontFamily: informationPage
              ? informationFont.style.fontFamily
              : 'var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif',
          }}
        >
          <DropdownMenuItem
            asChild
            className={cn(
              'cursor-pointer rounded-lg px-3 py-1.5 max-sm:min-h-[44px]',
              compact.landscapeOnly,
              pathname !== '/' && compact.phoneHome
            )}
          >
            {onHome && pathname === '/' ? (
              <button
                type="button"
                onClick={onHome}
                className="text-primary-9 text-[14px] leading-[18px]"
              >
                Home
              </button>
            ) : (
              <Link href="/" className="text-primary-9 text-[14px] leading-[18px]">
                Home
              </Link>
            )}
          </DropdownMenuItem>
          <DropdownMenuSeparator
            className={cn(
              'bg-neutral-200',
              compact.landscapeOnly,
              pathname !== '/' && compact.phoneHome
            )}
          />
          {MENU_ITEMS.map((item) => (
            <DropdownMenuGroup
              key={item.caption}
              className={
                item.slug === '/pricing' ? cn('md:hidden', compact.platformGroup) : undefined
              }
            >
              {item.submenu && (
                <DropdownMenuLabel className="px-3 pt-2 pb-1 text-[11px] leading-[16px] font-semibold tracking-[0.12em] text-neutral-500 uppercase">
                  {item.caption}
                </DropdownMenuLabel>
              )}
              {(item.submenu ?? [item]).map((page) => (
                <DropdownMenuItem
                  key={page.slug}
                  asChild
                  className="cursor-pointer rounded-lg px-3 py-1.5 max-sm:min-h-[44px]"
                >
                  <Link href={page.slug} className="text-primary-9 text-[14px] leading-[18px]">
                    {page.caption}
                  </Link>
                </DropdownMenuItem>
              ))}
              {item.submenu && <DropdownMenuSeparator className="bg-neutral-200" />}
            </DropdownMenuGroup>
          ))}
          <DropdownMenuGroup className={compact.landscapeOnly}>
            <DropdownMenuSeparator />
            {[
              { caption: 'Privacy', slug: '/privacy' },
              { caption: 'Terms', slug: '/terms' },
              { caption: 'Financing policy', slug: '/financing' },
              { caption: 'Enter platform', slug: '/app/virtual-lab' },
            ].map((page) => (
              <DropdownMenuItem
                key={page.slug}
                asChild
                className="cursor-pointer rounded-lg px-3 py-1.5"
              >
                <Link href={page.slug} className="text-primary-9 text-[14px] leading-[18px]">
                  {page.caption}
                </Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
