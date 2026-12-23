import { CATEGORIES } from '@/features/learn/constants';
import { BOX_CLASS } from '@/features/scan-config/components/shared/box-class';
import { cn } from '@/utils/css-class';

/** The sections shown, in order: every one but those `hidden`. */
export const visibleSections = (hidden: readonly string[]) =>
  CATEGORIES.filter((c) => !hidden.includes(c.key));

/** The classes of the faint box each section lists its entries in, and of what sits in it. */
export function listBox() {
  return {
    box: cn(
      BOX_CLASS,
      'learn-list bg-primary-9/[0.04] flex min-h-0 flex-1 flex-col gap-[12px] p-[12px] shadow-none'
    ),
    list: 'secondary-scrollbar -mx-[6px] -mb-[6px] min-h-0 overflow-y-auto px-[6px] pb-[6px]',
    title: 'text-[17px] leading-[23px] font-bold text-primary-9',
    count: 'text-[12px] leading-[16px] text-label',
    /** under the box's sticky headings, the box's own colour */
    stickyBg: 'bg-[#f0f2f4] text-label',
    chip: (on: boolean) =>
      cn(
        'inline-flex shrink-0 items-center gap-[5px] rounded-full border px-[10px] py-[3px] text-[11px] leading-[15px] font-semibold whitespace-nowrap transition-colors',
        on
          ? 'border-primary-9 bg-primary-9 text-white'
          : 'border-rule bg-white text-neutral-4 hover:border-neutral-2 hover:text-primary-9'
      ),
  };
}

/** What is shared: a page of the app, by its path, with a title and a line about it. */
export type TShared = { title: string; text?: string; path: string };

/**
 * Shares a page: the device's own share sheet where there is one, else the link copied. Says which,
 * or 'none' when the person closed the sheet or the clipboard refused.
 */
export async function shareLink({
  title,
  text,
  path,
}: TShared): Promise<'shared' | 'copied' | 'none'> {
  const url = new URL(path, window.location.origin).toString();
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (error) {
      // closed without sharing: nothing to say
      if (error instanceof DOMException && error.name === 'AbortError') return 'none';
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'none';
  }
}
