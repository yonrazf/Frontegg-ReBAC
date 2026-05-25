"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const auth_1 = require("./auth");
const config_1 = require("./config");
const documents_1 = require("./documents");
const frontegg_api_1 = require("./frontegg-api");
const entitlements_1 = require("./entitlements");
const app = (0, express_1.default)();
app.use((0, cors_1.default)({
    origin: ["http://localhost:5173", "http://127.0.0.1:5173"],
    credentials: true,
}));
app.use(express_1.default.json());
app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
});
app.get("/api/documents", auth_1.requireAuth, async (req, res) => {
    try {
        const userId = req.user.userId;
        const readableIds = new Set(await (0, entitlements_1.listReadableDocumentIds)(userId));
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
app.get("/api/documents/:id", auth_1.requireAuth, async (req, res) => {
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
        res.json({ document: doc, permissions: { read: canRead, write: canWrite } });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            message: err instanceof Error ? err.message : "Failed to load document",
        });
    }
});
app.post("/api/documents", auth_1.requireAuth, async (req, res) => {
    try {
        const userId = req.user.userId;
        const title = typeof req.body?.title === "string" && req.body.title.trim()
            ? req.body.title.trim()
            : "Untitled document";
        const doc = (0, documents_1.createDocument)(userId, title);
        await (0, frontegg_api_1.assignRelations)([(0, frontegg_api_1.userEditorAssignment)(userId, doc.id)]);
        res.status(201).json({ document: doc, permissions: { read: true, write: true } });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            message: err instanceof Error ? err.message : "Failed to create document",
        });
    }
});
app.put("/api/documents/:id", auth_1.requireAuth, async (req, res) => {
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
        res.json({ document: doc, permissions: { read: true, write: true } });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            message: err instanceof Error ? err.message : "Failed to update document",
        });
    }
});
app.post("/api/documents/:id/share", auth_1.requireAuth, async (req, res) => {
    try {
        const userId = req.user.userId;
        const { id } = req.params;
        const subjectKey = typeof req.body?.userId === "string" ? req.body.userId.trim() : "";
        const role = req.body?.role === "viewer" ? "viewer" : "editor";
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
        const assignment = role === "viewer"
            ? (0, frontegg_api_1.userViewerAssignment)(subjectKey, id)
            : (0, frontegg_api_1.userEditorAssignment)(subjectKey, id);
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
app.listen(config_1.config.port, () => {
    console.log(`ReBAC docs API http://localhost:${config_1.config.port}`);
});
