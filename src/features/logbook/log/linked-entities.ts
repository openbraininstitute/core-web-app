import type { Node as PmNode } from '@tiptap/pm/model';
import type { ILinkedEntity } from '@/features/logbook/types';

/** The entities linked in a page, each once, in reading order. Text blocks are skipped whole: an entity is never inside one. */
export function linkedEntitiesOf(doc: PmNode): ILinkedEntity[] {
  const found = new Map<string, ILinkedEntity>();
  doc.descendants((node, at) => {
    if (node.type.name !== 'entity') return !node.isTextblock;
    const type = String(node.attrs['type']);
    const entityId = String(node.attrs['entityId']);
    const key = `${type}:${entityId}`;
    if (!found.has(key)) found.set(key, { type, entityId, label: String(node.attrs['label']), at });
    return false;
  });
  return [...found.values()];
}

/** Searches by the name on screen: `nameOf` gives it, the label saved in the block when the entity is not loaded. */
export function searchLinkedEntities(
  entities: readonly ILinkedEntity[],
  query: string,
  nameOf: (entity: ILinkedEntity, index: number) => string = (entity) => entity.label
): readonly ILinkedEntity[] {
  const needle = query.trim().toLowerCase();
  return needle.length === 0
    ? entities
    : entities.filter((entity, index) => nameOf(entity, index).toLowerCase().includes(needle));
}
