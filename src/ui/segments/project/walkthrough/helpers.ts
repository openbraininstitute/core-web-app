import { match } from 'ts-pattern';

type TPhoneChapterInput = {
  width: number;
  height: number;
  titleHeight: number;
  tailHeight: number;
  ai: boolean;
  closing: boolean;
  /** Top of the chapter menu pinned at the foot, from the top of the screen. */
  navTop: number;
};

type TPhoneChapterLayout = {
  titleTop: number;
  mediaTop: number;
  copyTop: number;
};

const NAV_CLEARANCE = 16;
const HIGHEST_TITLE_TOP = 84;

function layoutAt(
  { width, height, titleHeight, tailHeight, ai, closing }: TPhoneChapterInput,
  tight: boolean
) {
  const compact = height < 650;
  const mediaHeight = match({ ai, closing })
    .with({ ai: true }, () => 0)
    .with({ closing: true }, () =>
      Math.min(((width - 32) * 1066 * 1.25) / 1633, height * (compact ? 0.28 : 0.36))
    )
    .otherwise(() => Math.min((width - 32) * 0.5625, height * (compact ? 0.2 : 0.25)));
  const titleMediaGap = match(height)
    .when(
      () => compact || tight,
      () => 16
    )
    .when(
      (h) => h >= 740,
      () => 60
    )
    .otherwise(() => 40);
  const mediaCopyGap = compact || tight ? 20 : 32;
  const groupHeight =
    titleHeight + titleMediaGap + (ai ? 0 : mediaHeight + mediaCopyGap) + tailHeight;
  const titleTop = compact
    ? Math.max(100, (height - 120 + 100 - groupHeight) / 2)
    : Math.max(104, (height - groupHeight) / 2 + 6);
  return { titleTop, titleMediaGap, mediaHeight, mediaCopyGap, groupHeight };
}

/** Where a chapter's title, media and copy stand on a phone, all of them above the chapter menu. */
export function phoneChapterLayout(input: TPhoneChapterInput): TPhoneChapterLayout {
  const lowest = input.navTop - NAV_CLEARANCE;
  const lifted = (layout: ReturnType<typeof layoutAt>) =>
    Math.max(HIGHEST_TITLE_TOP, Math.min(layout.titleTop, lowest - layout.groupHeight));
  const roomy = layoutAt(input, false);
  const fits = lifted(roomy) + roomy.groupHeight <= lowest;
  const chosen = fits ? roomy : layoutAt(input, true);
  const titleTop = lifted(chosen);
  const mediaTop = titleTop + input.titleHeight + chosen.titleMediaGap;
  const copyTop = mediaTop + (input.ai ? 0 : chosen.mediaHeight + chosen.mediaCopyGap);
  return { titleTop, mediaTop, copyTop };
}
