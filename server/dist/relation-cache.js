"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cacheRelations = cacheRelations;
exports.evictRelations = evictRelations;
exports.hasCachedPermission = hasCachedPermission;
exports.listCachedTargetIds = listCachedTargetIds;
const types_1 = require("./types");
const TTL_MS = 60000;
const cache = new Map();
function cacheKey(subjectEntityTypeKey, subjectKey, relationKey, targetEntityTypeKey, targetKey) {
    return `${subjectEntityTypeKey}:${subjectKey}:${relationKey}:${targetEntityTypeKey}:${targetKey}`;
}
function evictExpired() {
    const now = Date.now();
    for (const [key, entry] of cache) {
        if (entry.expiresAt <= now)
            cache.delete(key);
    }
}
function cacheRelations(assignments) {
    const expiresAt = Date.now() + TTL_MS;
    for (const a of assignments) {
        const key = cacheKey(a.subjectEntityTypeKey, a.subjectKey, a.relationKey, a.targetEntityTypeKey, a.targetKey);
        cache.set(key, { ...a, expiresAt });
    }
}
function evictRelations(assignments) {
    for (const a of assignments) {
        cache.delete(cacheKey(a.subjectEntityTypeKey, a.subjectKey, a.relationKey, a.targetEntityTypeKey, a.targetKey));
    }
}
const ACTION_RELATIONS = {
    [types_1.ActionKey.READ_DOCUMENT]: [types_1.RelationKey.READER, types_1.RelationKey.WRITER],
    [types_1.ActionKey.WRITE_DOCUMENT]: [types_1.RelationKey.WRITER],
    [types_1.ActionKey.READ_FOLDER]: [types_1.RelationKey.READER, types_1.RelationKey.WRITER],
    [types_1.ActionKey.WRITE_FOLDER]: [types_1.RelationKey.WRITER],
};
function hasCachedPermission(userId, targetEntityType, targetKey, action) {
    evictExpired();
    const now = Date.now();
    const relations = ACTION_RELATIONS[action] ?? [];
    return relations.some((rel) => {
        const entry = cache.get(cacheKey(types_1.EntityTypeKey.USER, userId, rel, targetEntityType, targetKey));
        return entry !== undefined && entry.expiresAt > now;
    });
}
function listCachedTargetIds(userId, targetEntityType, action) {
    evictExpired();
    const now = Date.now();
    const relations = new Set(ACTION_RELATIONS[action] ?? []);
    const ids = [];
    for (const entry of cache.values()) {
        if (entry.expiresAt > now &&
            entry.subjectEntityTypeKey === types_1.EntityTypeKey.USER &&
            entry.subjectKey === userId &&
            entry.targetEntityTypeKey === targetEntityType &&
            relations.has(entry.relationKey)) {
            ids.push(entry.targetKey);
        }
    }
    return ids;
}
