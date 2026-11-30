/** The format version this viewer reads; Bluenaas refuses to build another. Free of imports, for the worker. */
export const SPINY_MORPHOLOGY_PACK_VERSION = 1;

/** The pack's parts, each a byte range of the file, end excluded. */
export type TSpinyMorphologyPackParts = {
  morphology: [number, number];
  view: [number, number];
  full: [number, number];
};
