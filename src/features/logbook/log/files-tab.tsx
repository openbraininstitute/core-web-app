import { useEditorState } from '@tiptap/react';
import { isNotNil } from 'es-toolkit';
import { motion, useReducedMotion } from 'motion/react';
import { useId, useMemo, useState } from 'react';
import { match } from 'ts-pattern';

import { SPRING_SWAP } from '@/constants/motion';
import { artifactTreeOf, useArtifacts } from '@/features/logbook/api/log-files';
import { RowsSkeleton } from '@/features/logbook/elements/skeletons';
import { ArtifactIcon } from '@/features/logbook/log/artifact-icon';
import { useLogContext } from '@/features/logbook/log/context';
import { headingsOf, outlineTreeOf, sameHeadings, sectionAt } from '@/features/logbook/log/outline';
import { Collapse } from '@/ui/molecules/collapse';
import { FileTree, FileTreeFile, FileTreeFolder } from '@/ui/molecules/file-tree';
import { Icon } from '@/ui/molecules/icon';

import type { ReactNode } from 'react';
import type {
  IArtifact,
  IArtifactFolder,
  IFilesTabProps,
  IOutlineNode,
} from '@/features/logbook/types';

const PART =
  'flex h-8 w-full items-center gap-1.5 rounded-full border-0 bg-transparent px-2 text-left text-[12px] font-bold tracking-[0.04em] text-neutral-4 uppercase transition-colors duration-150 hover:bg-fill-pill-hover';
const NOTE = 'm-0 px-2 text-[13px] leading-normal text-neutral-4';
const FOLDER = 'folder:';
const NO_ARTIFACTS: readonly IArtifact[] = [];
const NONE: ReadonlySet<string> = new Set();

function Part({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  const [open, setOpen] = useState(true);
  const reduce = useReducedMotion();
  const id = useId();
  return (
    <section>
      <button
        type="button"
        className={PART}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((now) => !now)}
      >
        <motion.span
          className="flex"
          aria-hidden="true"
          animate={{ rotate: open ? 90 : 0 }}
          transition={reduce ? { duration: 0 } : SPRING_SWAP}
        >
          <Icon name="chevronRight" size={11} stroke={2.4} />
        </motion.span>
        {title}
      </button>
      <Collapse open={open} id={id}>
        <div className="pt-1 pb-4">{children}</div>
      </Collapse>
    </section>
  );
}

const folderRows = (folder: IArtifactFolder): ReactNode => [
  ...folder.folders.map((inner) => (
    <FileTreeFolder
      key={inner.key}
      value={`${FOLDER}${inner.key}`}
      name={`${inner.name}/`}
      icon={<Icon name="folder" size={15} />}
      end={<span className="text-[12px] text-neutral-4 tabular-nums">{inner.count}</span>}
    >
      {folderRows(inner)}
    </FileTreeFolder>
  )),
  ...folder.files.map((artifact) => (
    <FileTreeFile
      key={artifact.id}
      value={artifact.id}
      name={artifact.name}
      icon={<ArtifactIcon artifact={artifact} size={18} />}
    />
  )),
];

const outlineRows = (nodes: readonly IOutlineNode[]): ReactNode =>
  nodes.map(({ heading, children }) => {
    const name = heading.text || 'Untitled section';
    return children.length > 0 ? (
      <FileTreeFolder key={heading.key} value={heading.key} name={name}>
        {outlineRows(children)}
      </FileTreeFolder>
    ) : (
      <FileTreeFile key={heading.key} value={heading.key} name={name} />
    );
  });

const foldersOf = (nodes: readonly IOutlineNode[]): string[] =>
  nodes.flatMap((node) =>
    node.children.length > 0 ? [node.heading.key, ...foldersOf(node.children)] : []
  );

export function FilesTab(props: IFilesTabProps) {
  const { editor, active, onShow, onOpenArtifact } = props;
  const { project, logId } = useLogContext();
  const artifacts = useArtifacts(logId, project);
  const all = artifacts.data ?? NO_ARTIFACTS;
  const tree = useMemo(() => artifactTreeOf(all.filter((a) => isNotNil(a.path))), [all]);
  const [openFolders, setOpenFolders] = useState(NONE);

  const { headings, current } = useEditorState({
    editor,
    selector: ({ editor: now }) => {
      const found = headingsOf(now.state.doc);
      return { headings: found, current: sectionAt(found, now.state.selection.from) };
    },
    equalityFn: (a, b) =>
      b !== null && a.current === b.current && sameHeadings(a.headings, b.headings),
  });
  const outline = useMemo(() => outlineTreeOf(headings), [headings]);
  const [folded, setFolded] = useState(NONE);
  const unfolded = useMemo(
    () => new Set(foldersOf(outline).filter((value) => !folded.has(value))),
    [outline, folded]
  );

  const pickFile = (value: string): void => {
    if (!value.startsWith(FOLDER)) onOpenArtifact(value);
  };
  const pickHeading = (value: string): void => {
    const heading = headingsOf(editor.state.doc).find(({ key }) => key === value);
    if (isNotNil(heading)) onShow(heading.at);
  };
  const foldHeadings = (open: ReadonlySet<string>): void =>
    setFolded(new Set(foldersOf(outline).filter((value) => !open.has(value))));

  return (
    <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-3 pb-10">
      <Part title="Files">
        {match(artifacts)
          .with({ status: 'pending' }, () => <RowsSkeleton count={3} />)
          .with({ status: 'error' }, ({ error }) => (
            <p className={NOTE}>The files could not be listed: {error.message}</p>
          ))
          .otherwise(() =>
            tree.folders.length + tree.files.length === 0 ? (
              <p className={NOTE}>No files yet. Uploads and the agent's files show up here.</p>
            ) : (
              <FileTree
                label="Files"
                value={active}
                onValueChange={pickFile}
                expanded={openFolders}
                onExpandedChange={setOpenFolders}
              >
                {folderRows(tree)}
              </FileTree>
            )
          )}
      </Part>
      <Part title="Outline">
        {outline.length === 0 ? (
          <p className={NOTE}>No sections yet. Headings in the log show up here.</p>
        ) : (
          <FileTree
            label="Outline"
            value={current}
            onValueChange={pickHeading}
            expanded={unfolded}
            onExpandedChange={foldHeadings}
            foldOnSelect={false}
          >
            {outlineRows(outline)}
          </FileTree>
        )}
      </Part>
    </div>
  );
}
