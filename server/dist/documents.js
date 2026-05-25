"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDocument = getDocument;
exports.listAllDocuments = listAllDocuments;
exports.createDocument = createDocument;
exports.updateDocument = updateDocument;
const crypto_1 = require("crypto");
const documents = new Map();
function getDocument(id) {
    return documents.get(id);
}
function listAllDocuments() {
    return [...documents.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
function createDocument(ownerId, title) {
    const id = `doc_${(0, crypto_1.randomUUID)().slice(0, 8)}`;
    const doc = {
        id,
        title,
        content: "",
        ownerId,
        updatedAt: new Date().toISOString(),
    };
    documents.set(id, doc);
    return doc;
}
function updateDocument(id, patch) {
    const doc = documents.get(id);
    if (!doc)
        return undefined;
    if (patch.title !== undefined)
        doc.title = patch.title;
    if (patch.content !== undefined)
        doc.content = patch.content;
    doc.updatedAt = new Date().toISOString();
    return doc;
}
