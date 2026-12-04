export function visibleElectrodeIds(
  electrodes: readonly { id: string }[],
  hiddenIds: ReadonlySet<string>
): string[] {
  return electrodes.filter(({ id }) => !hiddenIds.has(id)).map(({ id }) => id);
}
