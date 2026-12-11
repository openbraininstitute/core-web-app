// eslint-disable-line @typescript-eslint/no-explicit-any

export type TWfParam = {
  name: string;
  title: string;
  description?: string;
  /** What it takes, e.g. "number, or a list of numbers", or "Circuit | CircuitFromID". */
  typeLabel: string;
  /** Blocks it may be, where it is itself a block. */
  blocks?: string[];
  defaultValue?: string;
  options?: string[];
  units?: string;
  min?: number;
  max?: number;
  uiElement?: string;
  required: boolean;
};

export type TWfBlock = {
  id: string;
  title: string;
  description?: string;
  params: TWfParam[];
};

export type TWfSection = {
  key: string;
  title: string;
  description?: string;
  group?: string;
  /** "block_single": one block; "block_dictionary": any number, named, of the kinds listed. */
  kind: string;
  singular?: string;
  blocks: string[];
};

export type TWfConfig = {
  id: string;
  title: string;
  description?: string;
  groups: string[];
  sections: TWfSection[];
};

export type TWorkflows = {
  version?: string;
  configs: TWfConfig[];
  blocks: Record<string, TWfBlock>;
};
