"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../../auth");
const documents_1 = require("../../documents");
const entitlements_1 = require("../../entitlements");
const frontegg_api_1 = require("../../frontegg-api");
const folders_1 = require("../../folders");
const router = (0, express_1.Router)();
router.get("/documents", auth_1.requireAuth, async (req, res) => {
    try {
        const userId = req.user.userId;
        const readableIds = new Set(await (0, entitlements_1.listReadableDocumentIdsByUserId)(userId));
        console.log("readableIds", readableIds);
        const docs = (0, documents_1.listAllDocuments)().filter((d) => readableIds.has(d.id));
        res.json({ documents: docs });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            message: err instanceof Error ? err.message : "Failed to list documents",
        });
    }
});
router.get("/documents/:id", auth_1.requireAuth, async (req, res) => {
    try {
        const userId = req.user.userId;
        const { id } = req.params;
        const doc = (0, documents_1.getDocument)(id);
        if (!doc) {
            res.status(404).json({ message: "Document not found" });
            return;
        }
        const [canRead, canWrite] = await Promise.all([
            (0, entitlements_1.canReadDocument)(userId, id),
            (0, entitlements_1.canWriteDocument)(userId, id),
        ]);
        if (!canRead) {
            res.status(403).json({ message: "Access denied" });
            return;
        }
        res.json({
            document: doc,
            permissions: { read_doc: canRead, write_doc: canWrite },
        });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            message: err instanceof Error ? err.message : "Failed to load document",
        });
    }
});
router.post("/documents", auth_1.requireAuth, async (req, res) => {
    try {
        const userId = req.user.userId;
        const title = typeof req.body?.title === "string" && req.body.title.trim()
            ? req.body.title.trim()
            : "Untitled document";
        const folderId = typeof req.body?.folderId === "string" && req.body.folderId.trim()
            ? req.body.folderId.trim()
            : undefined;
        if (folderId) {
            if (!(0, folders_1.getFolder)(folderId)) {
                res.status(404).json({ message: "Folder not found" });
                return;
            }
            if (!(await (0, entitlements_1.canWriteFolder)(userId, folderId))) {
                res.status(403).json({
                    message: "You need write access on the folder to add a document",
                });
                return;
            }
        }
        const doc = (0, documents_1.createDocument)(userId, title, folderId);
        const relations = [(0, frontegg_api_1.userWriterAssignment)(userId, doc.id)];
        if (folderId) {
            relations.push((0, frontegg_api_1.folderDocumentAssignment)(folderId, doc.id));
        }
        await (0, frontegg_api_1.assignRelations)(relations);
        res.status(201).json({
            document: doc,
            permissions: { read_doc: true, write_doc: true },
        });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            message: err instanceof Error ? err.message : "Failed to create document",
        });
    }
});
router.put("/documents/:id", auth_1.requireAuth, async (req, res) => {
    try {
        const userId = req.user.userId;
        const { id } = req.params;
        if (!(await (0, entitlements_1.canWriteDocument)(userId, id))) {
            res.status(403).json({ message: "You cannot edit this document" });
            return;
        }
        const doc = (0, documents_1.updateDocument)(id, {
            title: typeof req.body?.title === "string" ? req.body.title : undefined,
            content: typeof req.body?.content === "string" ? req.body.content : undefined,
        });
        if (!doc) {
            res.status(404).json({ message: "Document not found" });
            return;
        }
        res.json({
            document: doc,
            permissions: { read_doc: true, write_doc: true },
        });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            message: err instanceof Error ? err.message : "Failed to update document",
        });
    }
});
router.post("/documents/:id/share", auth_1.requireAuth, async (req, res) => {
    try {
        const userId = req.user.userId;
        const { id } = req.params;
        const subjectKey = typeof req.body?.userId === "string" ? req.body.userId.trim() : "";
        const role = req.body?.role === "reader" ? "reader" : "writer";
        if (!subjectKey) {
            res.status(400).json({ message: "userId is required" });
            return;
        }
        if (!(await (0, entitlements_1.canWriteDocument)(userId, id))) {
            res.status(403).json({ message: "Only editors can share this document" });
            return;
        }
        if (!(0, documents_1.getDocument)(id)) {
            res.status(404).json({ message: "Document not found" });
            return;
        }
        const assignment = role === "reader"
            ? (0, frontegg_api_1.userReaderAssignment)(subjectKey, id)
            : (0, frontegg_api_1.userWriterAssignment)(subjectKey, id);
        await (0, frontegg_api_1.assignRelations)([assignment]);
        res.status(201).json({ ok: true, assignment });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            message: err instanceof Error ? err.message : "Failed to share document",
        });
    }
});
exports.default = router;
