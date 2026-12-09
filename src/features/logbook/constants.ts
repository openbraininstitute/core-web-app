import { config } from '@/config';
import { NoticeKind } from '@/features/logbook/types';

import type { TNoticeKind } from '@/features/logbook/types';

/** One minute in milliseconds. */
export const MINUTE_MS = 60_000;

/** One hour in milliseconds. */
export const HOUR_MS = 60 * MINUTE_MS;

/** One day in milliseconds. */
export const DAY_MS = 24 * HOUR_MS;

/** How often `useNow` ticks by default. */
export const CLOCK_MS = 400;

/** Research logs per list page. */
export const LOGS_PAGE_SIZE = 10;

/** Backstop read of the page list: the server's `pages` notice refreshes it at once (useRefreshPages). */
export const PAGES_REFRESH_MS = 120_000;

/** Quiet time after the last `pages` notice before the list is read again: one read per burst. */
export const PAGES_NOTICE_DEBOUNCE_MS = 200;

/** Most Yjs client ids asked in one writers request. */
export const WRITERS_MAX_CLIENTS = 100;

/** Edits by one writer closer than this join one activity run. */
export const ACTIVITY_GAP_MS = 5 * MINUTE_MS;

/** Most removed characters kept as text on one activity run. */
export const ACTIVITY_REMOVED_MAX_CHARS = 1000;

/** Largest file a log accepts, in bytes. */
export const UPLOAD_MAX_BYTES = config.LOGBOOK_UPLOAD_MAX_MB * 1024 * 1024;

/** How long a failed upload keeps its block and red ring before the block is removed. */
export const UPLOAD_FAILED_SHOW_MS = 2400;

/** How long "Copied" (or "Copy failed") shows on an artifact's Copy button, in ms. */
export const COPY_SHOW_MS = 1500;

/** Code longer than this is shown without highlighting. */
export const HIGHLIGHT_MAX_CHARS = 200_000;

/** Wait after the last keystroke before a log search runs. */
export const SEARCH_WAIT_MS = 250;

/** Default and widest log rail width, in px. */
export const RAIL_MAX = 364;

/** Narrowest open log rail width, in px. */
export const RAIL_FLOOR = 220;

/** Dragging the log rail narrower than this (px) closes it. */
export const RAIL_SHUT_BELOW = 110;

/** Window width (px) from which the wide layout is used. */
export const LAYOUT_WIDE_MIN = 1180;

/** Window width (px) from which the compact layout is used. */
export const LAYOUT_COMPACT_MIN = 820;

/** Width of the log order panel, in px. */
export const LOG_ORDER_WIDTH = 264;

/** Smallest artifact zoom. */
export const ZOOM_MIN = 0.05;

/** Largest artifact zoom. */
export const ZOOM_MAX = 16;

/** Zoom factor of one + or - step. */
export const ZOOM_STEP = 1.25;

/** Faces shown in the presence stack before +N. */
export const PRESENCE_STACK = 2;

/** A collaborator seen within this is shown as active. */
export const PRESENCE_ACTIVE_MS = 2500;

/** You are shown as active this long after your last edit. */
export const PRESENCE_YOU_ACTIVE_MS = 3000;

/** An agent that wrote within this is shown as present. */
export const PRESENCE_AGENT_MS = 30_000;

/** Most pieces shown for one history run. */
export const HISTORY_MAX_PIECES = 6;

/** How long an agent toast stays on screen. */
export const AGENT_TOAST_MS = 7000;

/** Seconds a notice stays on screen; 0 keeps it until dismissed. */
export const NOTICE_SECONDS: Readonly<Record<TNoticeKind, number>> = {
  [NoticeKind.Success]: 4.5,
  [NoticeKind.Info]: 6,
  [NoticeKind.Warning]: 9,
  [NoticeKind.Error]: 0,
};

/** Disconnected this long, the save status shows offline. */
export const OFFLINE_AFTER_MS = 2000;

/** Wait for the server's saved notice before treating it as lost. */
export const OTHERS_SAVE_WAIT_MS = 5000;

/** The entity picker's grid `id`: keeps its saved filters and ticked rows apart from the Data page's listing of the same type. */
export const ENTITY_PICKER_GRID_ID = 'logbook-picker';

/** Height of the block menu's handle, in px. */
export const BLOCK_MENU_HANDLE_PX = 28;

/** How many of a folder's files show on the sheet that sticks out of its card. */
export const FOLDER_PEEK = 3;

/** Longest page name typed after `[[` that still keeps the page list open. */
export const PAGE_QUERY_MAX = 60;

/** Most pages shown in the `[[` list; typing more of the name narrows it. */
export const PAGE_LINK_LIST_MAX = 8;

/** Pages scrolled away from stay mounted, so scrolling back is instant. */
export const WARM_PAGES = 2;

/** How long a warm page keeps its editor and socket before they are freed. */
export const WARM_KEEP_MS = 60_000;

/** A page this close to the screen (one screen above or below) opens its editor and socket. */
export const NEAR_MARGIN = '100% 0px';

/** A page opens only once it stays near this long, so a fast scroll does not open every page. */
export const NEAR_DWELL_MS = 200;

/** Most pages near the screen open at once; the ones closest to the page being read win. */
export const NEAR_MAX = 6;

/** The line the page being read crosses: 30% from the top of the scroll area. */
export const READING_LINE = '-30% 0px -69% 0px';

/** Height of a page not measured yet. */
export const PAGE_GUESS_PX = 320;

/** A page is at least one A4 sheet tall: its width times √2. It grows with what it holds. */
export const SHEET_RATIO = Math.SQRT2;

/** Grey gap between two pages of the log. */
export const SHEET_GAP_PX = 24;

/** White margin at the top and bottom of a page. */
export const SHEET_PAD_PX = 48;

/** Least page height before its width is measured (an 840 px wide page). */
export const SHEET_GUESS_PX = 1188;

/** A hidden tab's page disconnects after this long; 0 never. */
export const HIDDEN_PAUSE_MS = config.LOGBOOK_COLLABORATION_HIDDEN_PAUSE_S * 1000;

/** A shown page in a window without focus disconnects after this long; 0 never. */
export const BLUR_PAUSE_MS = config.LOGBOOK_COLLABORATION_BLUR_PAUSE_S * 1000;

/** How often unacknowledged changes are checked again. */
export const RECHECK_MS = 10_000;

/** First rejoin wait after the server sheds a socket; matches the server's 10 s hold. */
export const REJOIN_FIRST_MS = 10_000;

/** Longest rejoin wait; the provider's own reconnect cap. */
export const REJOIN_MAX_MS = 30_000;

/** Shortest rejoin wait. */
export const REJOIN_MIN_MS = 5000;

/** How long another writer's change stays highlighted. */
export const CHANGE_HIGHLIGHT_MS = 5200;

/** Changes by one writer closer than this merge into one event. */
export const CHANGE_COALESCE_MS = 8000;

/** Most change events kept. */
export const CHANGE_MAX_EVENTS = 30;

/** Send attempts per local copy at start-up. */
export const LOCAL_SYNC_TRIES = 3;

/** Wait between those send attempts. */
export const LOCAL_SYNC_PAUSE_MS = 1000;

/** Value stored under a tab's dirty key. */
export const DIRTY_YES = 1;

/** Most Yjs clients remembered as writers. */
export const NOTICES_MAX_WRITERS = 1000;

/** FNV-1a 32-bit offset basis. */
export const FNV_OFFSET = 0x811c9dc5;

/** FNV-1a 32-bit prime. */
export const FNV_PRIME = 0x01000193;

/** Shared look of the logbook's popover panels. */
export const POPOVER_PANEL = 'w-auto rounded-2xl border-0 bg-white shadow-(--shadow-pop)';

/** Logbook look of a dropdown menu item; keeps each icon at its own size. */
export const DROPDOWN_ITEM = "focus:bg-fill-item-hover [&_svg:not([class*='size-'])]:size-auto";

/** Version part of the logbook's browser storage keys. */
export const STORAGE_VERSION = '202611201';

/** Shared look of the pill-shaped controls in the editor and artifact bars. */
export const CONTROL =
  'inline-flex h-9 flex-none items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold whitespace-nowrap';

/** In a pane 420 px wide or less, a bar control shows only its icon, in a white circle. */
export const CONTROL_ICON_ONLY =
  '@max-[420px]/pane:w-9 @max-[420px]/pane:justify-center @max-[420px]/pane:bg-white @max-[420px]/pane:px-0 @max-[420px]/pane:text-primary-9 @max-[420px]/pane:shadow-back-btn';

/** Hover intent of an unfolding title: wait this long before it opens, in ms. */
export const UNFOLD_OPEN_MS = 140;

/** And this long after the pointer leaves before it folds back, in ms. */
export const UNFOLD_CLOSE_MS = 90;

/** Shown while the pointer is on its `group/title`, or focused; always on touch screens. */
export const SHOW_ON_TITLE_HOVER =
  'opacity-0 transition-opacity duration-150 group-hover/title:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100';

/** Yjs fragment that holds a page's blocks. */
export const FRAGMENT = 'default';

/** Version of the page-copy database names, kept apart from STORAGE_VERSION so a settings change never orphans unsent copies. */
export const COPY_STORAGE_VERSION = '202611201';

/** Grey for an unknown person, entity or caret colour (palette neutral-4). */
export const FALLBACK_COLOUR = '#595959';

/** Most log ids in one contributors request; the server's limit. */
export const CONTRIBUTORS_MAX_IDS = 100;

/** Wait before sending a contributors request, so the cards shown together share one request. */
export const CONTRIBUTORS_BATCH_WAIT_MS = 10;
