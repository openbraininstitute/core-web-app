export const LabSearchKind = {
  Name: 'name',
  Id: 'id',
  Link: 'link',
  BadLink: 'badLink',
} as const;

/** An id is looked up as a lab and as a project; a link gives one or both of them. */
export type TLabSearch =
  | { kind: typeof LabSearchKind.Name; query: string }
  | {
      kind: typeof LabSearchKind.Id | typeof LabSearchKind.Link;
      labId: string | null;
      projectId: string | null;
    }
  | { kind: typeof LabSearchKind.BadLink };

export type TIdSearch = Extract<TLabSearch, { labId: string | null }>;

export type TSearchInputProps = {
  initial?: string;
  placeholder: string;
  className?: string;
  onNameSearch: (query: string) => void;
};

export const LabDialog = {
  Edit: 'edit',
  Cell: 'cell',
  Delete: 'delete',
  Status: 'status',
} as const;
export type TLabDialog = (typeof LabDialog)[keyof typeof LabDialog];

export const ProjectDialog = {
  Edit: 'edit',
  Delete: 'delete',
  Restore: 'restore',
  Status: 'status',
} as const;
export type TProjectDialog = (typeof ProjectDialog)[keyof typeof ProjectDialog];
