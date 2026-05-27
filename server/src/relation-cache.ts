import { ActionKey, EntityTypeKey, RelationKey } from "./types";

const TTL_MS = 60_000;

type CachedRelation = {
  subjectEntityTypeKey: EntityTypeKey;
  subjectKey: string;
  relationKey: RelationKey;
  targetEntityTypeKey: EntityTypeKey;
  targetKey: string;
  expiresAt: number;
};

const cache: Map<string, CachedRelation> = new Map();

function cacheKey(
  subjectEntityTypeKey: EntityTypeKey,
  subjectKey: string,
  relationKey: RelationKey,
  targetEntityTypeKey: EntityTypeKey,
  targetKey: string,
): string {
  return `${subjectEntityTypeKey}:${subjectKey}:${relationKey}:${targetEntityTypeKey}:${targetKey}`;
}

function evictExpired(): void {
  const now = Date.now();
  for (const [key, entry] of cache) {
    if (entry.expiresAt <= now) cache.delete(key);
  }
}

export function cacheRelations(
  assignments: {
    subjectEntityTypeKey: EntityTypeKey;
    subjectKey: string;
    relationKey: RelationKey;
    targetEntityTypeKey: EntityTypeKey;
    targetKey: string;
  }[],
): void {
  const expiresAt = Date.now() + TTL_MS;
  for (const a of assignments) {
    const key = cacheKey(
      a.subjectEntityTypeKey,
      a.subjectKey,
      a.relationKey,
      a.targetEntityTypeKey,
      a.targetKey,
    );
    cache.set(key, { ...a, expiresAt });
  }
}

export function evictRelations(
  assignments: {
    subjectEntityTypeKey: EntityTypeKey;
    subjectKey: string;
    relationKey: RelationKey;
    targetEntityTypeKey: EntityTypeKey;
    targetKey: string;
  }[],
): void {
  for (const a of assignments) {
    cache.delete(
      cacheKey(
        a.subjectEntityTypeKey,
        a.subjectKey,
        a.relationKey,
        a.targetEntityTypeKey,
        a.targetKey,
      ),
    );
  }
}

const ACTION_RELATIONS: Record<ActionKey, RelationKey[]> = {
  [ActionKey.READ_DOCUMENT]: [RelationKey.READER, RelationKey.WRITER],
  [ActionKey.WRITE_DOCUMENT]: [RelationKey.WRITER],
  [ActionKey.READ_FOLDER]: [RelationKey.READER, RelationKey.WRITER],
  [ActionKey.WRITE_FOLDER]: [RelationKey.WRITER],
};

export function hasCachedPermission(
  userId: string,
  targetEntityType: EntityTypeKey,
  targetKey: string,
  action: ActionKey,
): boolean {
  evictExpired();
  const now = Date.now();
  const relations = ACTION_RELATIONS[action] ?? [];
  return relations.some((rel) => {
    const entry = cache.get(
      cacheKey(EntityTypeKey.USER, userId, rel, targetEntityType, targetKey),
    );
    return entry !== undefined && entry.expiresAt > now;
  });
}

export function listCachedTargetIds(
  userId: string,
  targetEntityType: EntityTypeKey,
  action: ActionKey,
): string[] {
  evictExpired();
  const now = Date.now();
  const relations = new Set(ACTION_RELATIONS[action] ?? []);
  const ids: string[] = [];
  for (const entry of cache.values()) {
    if (
      entry.expiresAt > now &&
      entry.subjectEntityTypeKey === EntityTypeKey.USER &&
      entry.subjectKey === userId &&
      entry.targetEntityTypeKey === targetEntityType &&
      relations.has(entry.relationKey)
    ) {
      ids.push(entry.targetKey);
    }
  }
  return ids;
}
