export const LabSearchKind = {
  Name: 'name',
  Id: 'id',
  Link: 'link',
  BadLink: 'badLink',
} as const;

export type TLabSearch =
  | { kind: typeof LabSearchKind.Name; query: string }
  | { kind: typeof LabSearchKind.Id; id: string }
  | { kind: typeof LabSearchKind.Link; labId: string; projectId: string | null }
  | { kind: typeof LabSearchKind.BadLink };

export type TIdLookup = { labId: string; projectId: string | null };
