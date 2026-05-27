"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getFolder = getFolder;
exports.listAllFolders = listAllFolders;
exports.createFolder = createFolder;
exports.updateFolder = updateFolder;
exports.getFolderDocumentIds = getFolderDocumentIds;
const crypto_1 = require("crypto");
const entitlements_1 = require("./entitlements");
const folders = new Map();
function getFolder(id) {
    return folders.get(id);
}
function listAllFolders() {
    return [...folders.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
function createFolder(ownerId, title, parentFolderId) {
    const id = `folder_${(0, crypto_1.randomUUID)().slice(0, 8)}`;
    const folder = {
        id,
        title,
        parentFolderId,
        ownerId,
        updatedAt: new Date().toISOString(),
    };
    console.log("create folder", id, title, parentFolderId);
    folders.set(id, folder);
    return folder;
}
function updateFolder(id, patch) {
    const folder = folders.get(id);
    if (!folder) {
        return undefined;
    }
    if (patch.title !== undefined)
        folder.title = patch.title;
    folder.updatedAt = new Date().toISOString();
    return folder;
}
async function getFolderDocumentIds(id) {
    let documentIds = await (0, entitlements_1.listReadableDocumentIdsByFolderId)(id);
    return documentIds;
}
