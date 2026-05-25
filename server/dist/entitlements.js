"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.e10sClient = exports.ACTION_WRITE = exports.ACTION_READ = exports.ENTITY_DOCUMENT = exports.ENTITY_USER = void 0;
exports.userSubject = userSubject;
exports.canReadDocument = canReadDocument;
exports.canWriteDocument = canWriteDocument;
exports.listReadableDocumentIds = listReadableDocumentIds;
const e10s_client_1 = require("@frontegg/e10s-client");
const config_1 = require("./config");
exports.ENTITY_USER = "user";
exports.ENTITY_DOCUMENT = "document";
exports.ACTION_READ = "read";
exports.ACTION_WRITE = "write";
exports.e10sClient = e10s_client_1.EntitlementsClientFactory.create({
    engineEndpoint: config_1.config.engineEndpoint,
    engineToken: config_1.config.engineToken,
});
function userSubject(userId) {
    return { entityType: exports.ENTITY_USER, key: userId };
}
async function canReadDocument(userId, documentId) {
    const result = await exports.e10sClient.isEntitledTo(userSubject(userId), {
        type: e10s_client_1.RequestContextType.Entity,
        entityType: exports.ENTITY_DOCUMENT,
        key: documentId,
        action: exports.ACTION_READ,
    });
    return Boolean(result.result);
}
async function canWriteDocument(userId, documentId) {
    const result = await exports.e10sClient.isEntitledTo(userSubject(userId), {
        type: e10s_client_1.RequestContextType.Entity,
        entityType: exports.ENTITY_DOCUMENT,
        key: documentId,
        action: exports.ACTION_WRITE,
    });
    return Boolean(result.result);
}
async function listReadableDocumentIds(userId) {
    const response = await exports.e10sClient.lookupTargetEntities({
        entityType: exports.ENTITY_USER,
        entityId: userId,
        TargetEntityType: exports.ENTITY_DOCUMENT,
        action: exports.ACTION_READ,
        limit: 100,
    });
    return response.targets
        .filter((t) => t.permissionship !== "NO_PERMISSION")
        .map((t) => t.TargetEntityId);
}
