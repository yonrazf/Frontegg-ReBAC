"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.e10sClient = void 0;
exports.userSubject = userSubject;
exports.canReadDocument = canReadDocument;
exports.canWriteDocument = canWriteDocument;
exports.listReadableDocumentIdsByUserId = listReadableDocumentIdsByUserId;
exports.listReadableDocumentIdsByFolderId = listReadableDocumentIdsByFolderId;
exports.canAccessFolder = canAccessFolder;
exports.canWriteFolder = canWriteFolder;
exports.listReadableFolderIds = listReadableFolderIds;
const e10s_client_1 = require("@frontegg/e10s-client");
const config_1 = require("./config");
const relation_cache_1 = require("./relation-cache");
const types_1 = require("./types");
(0, config_1.assertEngineConfig)();
exports.e10sClient = e10s_client_1.EntitlementsClientFactory.create({
    engineEndpoint: config_1.config.engineEndpoint,
    engineToken: config_1.config.engineToken,
});
function userSubject(userId) {
    return { entityType: types_1.EntityTypeKey.USER, key: userId };
}
async function canReadDocument(userId, documentId) {
    if ((0, relation_cache_1.hasCachedPermission)(userId, types_1.EntityTypeKey.DOCUMENT, documentId, types_1.ActionKey.READ_DOCUMENT)) {
        return true;
    }
    const result = await exports.e10sClient.isEntitledTo(userSubject(userId), {
        type: e10s_client_1.RequestContextType.Entity,
        entityType: types_1.EntityTypeKey.DOCUMENT,
        key: documentId,
        action: types_1.ActionKey.READ_DOCUMENT,
    });
    return Boolean(result.result);
}
async function canWriteDocument(userId, documentId) {
    if ((0, relation_cache_1.hasCachedPermission)(userId, types_1.EntityTypeKey.DOCUMENT, documentId, types_1.ActionKey.WRITE_DOCUMENT)) {
        return true;
    }
    const result = await exports.e10sClient.isEntitledTo(userSubject(userId), {
        type: e10s_client_1.RequestContextType.Entity,
        entityType: types_1.EntityTypeKey.DOCUMENT,
        key: documentId,
        action: types_1.ActionKey.WRITE_DOCUMENT,
    });
    return Boolean(result.result);
}
async function listReadableDocumentIdsByUserId(userId) {
    const response = await exports.e10sClient.lookupTargetEntities({
        entityType: types_1.EntityTypeKey.USER,
        entityId: userId,
        TargetEntityType: types_1.EntityTypeKey.DOCUMENT,
        action: types_1.ActionKey.READ_DOCUMENT,
        limit: 100,
    });
    console.log("look up documnets available to user ", userId);
    console.log(response);
    const engineIds = response.targets
        .filter((t) => t.permissionship !== "NO_PERMISSION")
        .map((t) => t.TargetEntityId);
    const cachedIds = (0, relation_cache_1.listCachedTargetIds)(userId, types_1.EntityTypeKey.DOCUMENT, types_1.ActionKey.READ_DOCUMENT);
    return [...new Set([...engineIds, ...cachedIds])];
}
async function listReadableDocumentIdsByFolderId(folderId) {
    const response = await exports.e10sClient.lookupTargetEntities({
        entityType: types_1.EntityTypeKey.FOLDER,
        entityId: folderId,
        TargetEntityType: types_1.EntityTypeKey.DOCUMENT,
        action: types_1.ActionKey.READ_DOCUMENT,
    });
    return response.targets
        .filter((t) => t.permissionship !== "NO_PERMISSION")
        .map((t) => t.TargetEntityId);
}
async function canAccessFolder(userId, folderId) {
    if ((0, relation_cache_1.hasCachedPermission)(userId, types_1.EntityTypeKey.FOLDER, folderId, types_1.ActionKey.READ_FOLDER)) {
        return true;
    }
    const result = await exports.e10sClient.isEntitledTo(userSubject(userId), {
        type: e10s_client_1.RequestContextType.Entity,
        entityType: types_1.EntityTypeKey.FOLDER,
        key: folderId,
        action: types_1.ActionKey.READ_FOLDER,
    });
    return Boolean(result.result);
}
async function canWriteFolder(userId, folderId) {
    if ((0, relation_cache_1.hasCachedPermission)(userId, types_1.EntityTypeKey.FOLDER, folderId, types_1.ActionKey.WRITE_FOLDER)) {
        return true;
    }
    const result = await exports.e10sClient.isEntitledTo(userSubject(userId), {
        type: e10s_client_1.RequestContextType.Entity,
        entityType: types_1.EntityTypeKey.FOLDER,
        key: folderId,
        action: types_1.ActionKey.WRITE_FOLDER,
    });
    return Boolean(result.result);
}
async function listReadableFolderIds(userId) {
    const response = await exports.e10sClient.lookupTargetEntities({
        entityType: types_1.EntityTypeKey.USER,
        entityId: userId,
        TargetEntityType: types_1.EntityTypeKey.FOLDER,
        action: types_1.ActionKey.READ_FOLDER,
        limit: 100,
    });
    const engineIds = response.targets
        .filter((t) => t.permissionship !== "NO_PERMISSION")
        .map((t) => t.TargetEntityId);
    const cachedIds = (0, relation_cache_1.listCachedTargetIds)(userId, types_1.EntityTypeKey.FOLDER, types_1.ActionKey.READ_FOLDER);
    return [...new Set([...engineIds, ...cachedIds])];
}
