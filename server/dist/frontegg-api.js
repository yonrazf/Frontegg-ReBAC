"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getVendorToken = getVendorToken;
exports.entitlementsFetch = entitlementsFetch;
exports.assignRelations = assignRelations;
exports.unassignRelations = unassignRelations;
exports.userWriterAssignment = userWriterAssignment;
exports.userReaderAssignment = userReaderAssignment;
exports.folderReaderAssignment = folderReaderAssignment;
exports.folderWriterAssignment = folderWriterAssignment;
exports.folderDocumentAssignment = folderDocumentAssignment;
exports.folderParentAssignment = folderParentAssignment;
const config_1 = require("./config");
const relation_cache_1 = require("./relation-cache");
const types_1 = require("./types");
let cachedVendorToken = null;
async function getVendorToken() {
    if (cachedVendorToken && cachedVendorToken.expiresAt > Date.now() + 60000) {
        return cachedVendorToken.token;
    }
    const res = await fetch(`http://api.frontegg.com/auth/vendor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            clientId: config_1.config.fronteggClientId,
            secret: config_1.config.fronteggClientSecret,
        }),
    });
    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Frontegg vendor token failed (${res.status}): ${text}`);
    }
    const data = (await res.json());
    cachedVendorToken = {
        token: data.token,
        expiresAt: Date.now() + (data.expiresIn ?? 3600) * 1000,
    };
    return data.token;
}
async function entitlementsFetch(path, init) {
    const token = await getVendorToken();
    const base = config_1.config.entitlementsApiBase.replace(/\/$/, "");
    return fetch(`${base}${path}`, {
        ...init,
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            ...init?.headers,
        },
    });
}
async function assignRelations(assignments) {
    const res = await entitlementsFetch("/resources/relations/v1/assign", {
        method: "POST",
        body: JSON.stringify({ assignments }),
    });
    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Assign relations failed (${res.status}): ${text}`);
    }
    (0, relation_cache_1.cacheRelations)(assignments);
}
async function unassignRelations(assignments) {
    const res = await entitlementsFetch("/resources/relations/v1/unassign", {
        method: "POST",
        body: JSON.stringify({ assignments }),
    });
    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Unassign relations failed (${res.status}): ${text}`);
    }
    (0, relation_cache_1.evictRelations)(assignments);
}
function userWriterAssignment(userId, documentId) {
    return {
        subjectEntityTypeKey: types_1.EntityTypeKey.USER,
        subjectKey: userId,
        relationKey: types_1.RelationKey.WRITER,
        targetEntityTypeKey: types_1.EntityTypeKey.DOCUMENT,
        targetKey: documentId,
    };
}
function userReaderAssignment(userId, documentId) {
    return {
        subjectEntityTypeKey: types_1.EntityTypeKey.USER,
        subjectKey: userId,
        relationKey: types_1.RelationKey.READER,
        targetEntityTypeKey: types_1.EntityTypeKey.DOCUMENT,
        targetKey: documentId,
    };
}
function folderReaderAssignment(userId, folderId) {
    return {
        subjectEntityTypeKey: types_1.EntityTypeKey.USER,
        subjectKey: userId,
        relationKey: types_1.RelationKey.READER,
        targetEntityTypeKey: types_1.EntityTypeKey.FOLDER,
        targetKey: folderId,
    };
}
function folderWriterAssignment(userId, folderId) {
    return {
        subjectEntityTypeKey: types_1.EntityTypeKey.USER,
        subjectKey: userId,
        relationKey: types_1.RelationKey.WRITER,
        targetEntityTypeKey: types_1.EntityTypeKey.FOLDER,
        targetKey: folderId,
    };
}
function folderDocumentAssignment(folderId, documentId) {
    return {
        subjectEntityTypeKey: types_1.EntityTypeKey.FOLDER,
        subjectKey: folderId,
        relationKey: types_1.RelationKey.PARENT,
        targetEntityTypeKey: types_1.EntityTypeKey.DOCUMENT,
        targetKey: documentId,
    };
}
function folderParentAssignment(parentFolderId, childFolderId) {
    return {
        subjectEntityTypeKey: types_1.EntityTypeKey.FOLDER,
        subjectKey: parentFolderId,
        relationKey: types_1.RelationKey.PARENT,
        targetEntityTypeKey: types_1.EntityTypeKey.FOLDER,
        targetKey: childFolderId,
    };
}
