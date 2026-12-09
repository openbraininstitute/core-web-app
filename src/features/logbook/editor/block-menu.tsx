import { useQueryClient } from '@tanstack/react-query';
import { isNil, isNotNil } from 'es-toolkit';
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { UPLOAD_ACCEPT } from '@/features/logbook/api/log-files';
import { BLOCK_MENU_HANDLE_PX, DROPDOWN_ITEM } from '@/features/logbook/constants';
import {
  addBelow,
  addDividerBelow,
  addTableBelow,
  copyBlock,
  deleteBlock,
  findBlock,
  kindOfBlock,
  selectForInsert,
  turnInto,
} from '@/features/logbook/editor/block-actions';
import { kindLookOf, TEXT_STYLES } from '@/features/logbook/editor/formats';
import { LinkDialog } from '@/features/logbook/editor/link-dialog';
import { startPageLink } from '@/features/logbook/editor/page-link';
import { useLogContext } from '@/features/logbook/log/context';
import { reasonOf } from '@/features/logbook/log/notice';
import { uploadFiles } from '@/features/logbook/log/uploads';
import { BlockKind, NoticeKind } from '@/features/logbook/types';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/ui/molecules/dropdown-menu';
import { Icon } from '@/ui/molecules/icon';
import { cn } from '@/utils/css-class';

import type {
  IBlockMenuProps,
  IBlockTarget,
  IHeldBlock,
  TBlockKind,
} from '@/features/logbook/types';

const KINDS: readonly TBlockKind[] = [
  ...TEXT_STYLES.map((option) => option.style),
  BlockKind.OrderedList,
  BlockKind.BulletList,
  BlockKind.CodeBlock,
  BlockKind.Quote,
];
const TABLE_SIZES: readonly number[] = [2, 3, 4];
const IMAGE_ACCEPT = '.png,.jpg,.jpeg,.webp,.gif,.svg';

const PANEL = 'z-71 rounded-2xl border-0 bg-white p-2 text-primary-9 shadow-(--shadow-pop)';
const ITEM = cn(DROPDOWN_ITEM, 'cursor-pointer text-primary-9 focus:text-primary-9');
const TILE = cn(
  ITEM,
  'grid size-10 place-items-center gap-0 rounded-xl p-0 text-[16px] font-semibold aria-[current=true]:bg-fill-2'
);
const TILES = 'grid grid-cols-6 gap-1';
const ROW = cn(ITEM, 'gap-3 rounded-xl px-2.5 py-2 text-[15px]');
const RULE = 'mx-1 my-1.5 h-px bg-rule-soft';
const LABEL = 'px-2 pt-1.5 pb-1 text-[13px] font-semibold text-neutral-4';

function Glyph({ kind, size }: { readonly kind: TBlockKind | null; readonly size: number }) {
  const look = kindLookOf(kind);
  return isNil(look.icon) ? (
    <span aria-hidden="true">{look.glyph}</span>
  ) : (
    <Icon name={look.icon} size={size} />
  );
}

function KindTiles({
  active,
  disabled = false,
  onPick,
}: {
  readonly active: TBlockKind | null;
  readonly disabled?: boolean;
  readonly onPick: (kind: TBlockKind) => void;
}) {
  return KINDS.map((kind) => (
    <DropdownMenuItem
      key={kind}
      className={TILE}
      aria-current={kind === active}
      disabled={disabled}
      aria-label={kindLookOf(kind).label}
      title={kindLookOf(kind).label}
      onSelect={() => onPick(kind)}
    >
      <Glyph kind={kind} size={20} />
    </DropdownMenuItem>
  ));
}

/** The handle beside the block under the pointer, and its menu: turn into, cut, copy, delete, add below. */
export function BlockMenu({ editor, block, disabled, onPicker, onNotice }: IBlockMenuProps) {
  const { project, logId } = useLogContext();
  const client = useQueryClient();
  const files = useRef<HTMLInputElement>(null);
  const uploadUnder = useRef<IBlockTarget | null>(null);
  const afterClose = useRef<(() => void) | null>(null);
  const [held, setHeld] = useState<IHeldBlock | null>(null);
  const [linking, setLinking] = useState(false);
  if (disabled && isNotNil(held)) setHeld(null);

  const change = (open: boolean): void => {
    const found = open && isNotNil(block) ? findBlock(editor, block) : null;
    setHeld(
      isNil(found) || isNil(block)
        ? null
        : { block, target: { id: block.id, from: found.from }, kind: kindOfBlock(found.node) }
    );
  };
  const act = (run: (target: IBlockTarget) => unknown, then?: () => void): void => {
    if (isNil(held)) return;
    afterClose.current = then ?? (() => editor.commands.focus());
    run(held.target);
  };
  const failed = (title: string) => (error: unknown) =>
    onNotice({ kind: NoticeKind.Error, title, description: reasonOf(error) });
  const pickFiles = (accept: string) => (target: IBlockTarget) => {
    const input = files.current;
    if (isNil(input)) return;
    uploadUnder.current = target;
    input.accept = accept;
    input.click();
  };
  const upload = (input: HTMLInputElement): void => {
    const under = uploadUnder.current;
    uploadUnder.current = null;
    if (isNotNil(under)) selectForInsert(editor, under);
    void uploadFiles({ editor, logId, project, client, notify: onNotice }, input.files);
    input.value = '';
  };

  const shown = held?.block ?? block;
  const kind = isNil(held) ? (block?.blockKind ?? null) : held.kind;

  return (
    <>
      <input ref={files} type="file" multiple hidden onChange={(event) => upload(event.target)} />
      {isNil(held) ? null : (
        <div
          className="pointer-events-none absolute right-10 left-[52px] -z-1 rounded-lg bg-primary-0"
          style={{ top: held.block.top - 3, height: held.block.height + 6 }}
        />
      )}
      {isNil(shown) || disabled ? null : (
        <DropdownMenu open={isNotNil(held)} onOpenChange={change}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="absolute left-1.5 inline-flex items-center gap-px rounded-lg border border-rule bg-white pr-0.5 pl-1.5 text-[13px] font-semibold text-primary-6 shadow-block-btn hover:bg-soft data-[state=open]:bg-primary-0"
              style={{
                top: shown.top + Math.max(0, (shown.line - BLOCK_MENU_HANDLE_PX) / 2),
                height: BLOCK_MENU_HANDLE_PX,
              }}
              data-block-handle
              aria-label="Block actions"
              title="Block actions"
            >
              <span className="grid min-w-4 place-items-center">
                <Glyph kind={kind} size={15} />
              </span>
              <span className="flex text-neutral-4">
                <Icon name="grip" size={16} stroke={2.6} />
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            sideOffset={6}
            collisionPadding={8}
            className={cn(PANEL, 'w-[264px]')}
            aria-label="Block actions"
            onCloseAutoFocus={(event) => {
              const run = afterClose.current;
              afterClose.current = null;
              if (isNil(run)) return;
              event.preventDefault();
              run();
            }}
          >
            <div className={TILES}>
              <KindTiles
                active={held?.kind ?? null}
                disabled={isNil(held?.kind)}
                onPick={(to) => act((target) => turnInto(editor, target, to))}
              />
            </div>
            <div className={RULE} />
            <DropdownMenuItem
              className={ROW}
              onSelect={() =>
                act((target) =>
                  copyBlock(editor, target)
                    .then(() => deleteBlock(editor, target))
                    .catch(failed('The block was not cut'))
                )
              }
            >
              <Icon name="scissors" size={18} />
              Cut
            </DropdownMenuItem>
            <DropdownMenuItem
              className={ROW}
              onSelect={() =>
                act((target) => copyBlock(editor, target).catch(failed('The block was not copied')))
              }
            >
              <Icon name="copy" size={18} />
              Copy
            </DropdownMenuItem>
            <DropdownMenuItem
              className={ROW}
              onSelect={() => act((target) => deleteBlock(editor, target))}
            >
              <Icon name="trash" size={18} />
              Delete
            </DropdownMenuItem>
            <div className={RULE} />
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className={ROW}>
                <Icon name="plusSquare" size={18} />
                Add below
              </DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent sideOffset={10} className={cn(PANEL, 'w-[272px]')}>
                  <DropdownMenuLabel className={LABEL}>Basic</DropdownMenuLabel>
                  <div className={TILES}>
                    <KindTiles
                      active={null}
                      onPick={(add) => act((target) => addBelow(editor, target, add))}
                    />
                    <DropdownMenuItem
                      className={TILE}
                      aria-label="Divider"
                      title="Divider"
                      onSelect={() => act((target) => addDividerBelow(editor, target))}
                    >
                      <Icon name="divider" size={20} />
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className={TILE}
                      aria-label="Link"
                      title="Link"
                      onSelect={() =>
                        act(
                          (target) => addBelow(editor, target, BlockKind.Paragraph),
                          () => setLinking(true)
                        )
                      }
                    >
                      <Icon name="link" size={20} />
                    </DropdownMenuItem>
                  </div>
                  <DropdownMenuLabel className={LABEL}>Common</DropdownMenuLabel>
                  <DropdownMenuItem className={ROW} onSelect={() => act(pickFiles(IMAGE_ACCEPT))}>
                    <span className="flex text-warning-ink">
                      <Icon name="image" size={18} />
                    </span>
                    Image
                  </DropdownMenuItem>
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger className={ROW}>
                      <span className="flex text-green-main">
                        <Icon name="table" size={18} />
                      </span>
                      Table
                    </DropdownMenuSubTrigger>
                    <DropdownMenuPortal>
                      <DropdownMenuSubContent sideOffset={10} className={cn(PANEL, 'w-[180px]')}>
                        {TABLE_SIZES.map((size) => (
                          <DropdownMenuItem
                            key={size}
                            className={ROW}
                            onSelect={() => act((target) => addTableBelow(editor, target, size))}
                          >
                            {size} × {size}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuSubContent>
                    </DropdownMenuPortal>
                  </DropdownMenuSub>
                  <DropdownMenuLabel className={LABEL}>Insert</DropdownMenuLabel>
                  <DropdownMenuItem
                    className={ROW}
                    onSelect={() =>
                      act(
                        (target) => {
                          if (selectForInsert(editor, target)) onPicker();
                        },
                        () => undefined
                      )
                    }
                  >
                    <span className="flex text-primary-6">
                      <Icon name="link" size={18} />
                    </span>
                    Link entities
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className={ROW}
                    onSelect={() =>
                      act(
                        (target) => addBelow(editor, target, BlockKind.Paragraph),
                        () => startPageLink(editor)
                      )
                    }
                  >
                    <Icon name="page" size={18} />
                    Link a page
                  </DropdownMenuItem>
                  <DropdownMenuItem className={ROW} onSelect={() => act(pickFiles(UPLOAD_ACCEPT))}>
                    <span className="flex text-scope-public-fg">
                      <Icon name="upload" size={18} />
                    </span>
                    Upload a file
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {linking
        ? createPortal(
            <LinkDialog editor={editor} onClose={() => setLinking(false)} />,
            document.body
          )
        : null}
    </>
  );
}
