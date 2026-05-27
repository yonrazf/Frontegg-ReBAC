"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../../auth");
const entitlements_1 = require("../../entitlements");
const documents_1 = require("../../documents");
const folders_1 = require("../../folders");
const frontegg_api_1 = require("../../frontegg-api");
const router = (0, express_1.Router)();
async function folderPermissions(userId, folderId) {
    const [read_folder, write_folder] = await Promise.all([
        (0, entitlements_1.canAccessFolder)(userId, folderId),
        (0, entitlements_1.canWriteFolder)(userId, folderId),
    ]);
    return { read_folder, write_folder };
}
router.get("/folders", auth_1.requireAuth, async (req, res) => {
    try {
        const userId = req.user.userId;
        const readableIds = new Set(await (0, entitlements_1.listReadableFolderIds)(userId));
        const folders = (0, folders_1.listAllFolders)().filter((f) => readableIds.has(f.id));
        const withPermissions = await Promise.all(folders.map(async (folder) => ({
            ...folder,
            permissions: await folderPermissions(userId, folder.id),
        })));
        res.json({ folders: withPermissions });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({ message: "Failed to list folders" });
    }
});
router.get("/folders/:id", auth_1.requireAuth, async (req, res) => {
    try {
        const userId = req.user.userId;
        const { id } = req.params;
        const folder = (0, folders_1.getFolder)(id);
        if (!folder) {
            res.status(404).json({ message: "Folder not found" });
            return;
        }
        const permissions = await folderPermissions(userId, id);
        if (!permissions.read_folder) {
            res.status(403).json({ message: "Access denied" });
            return;
        }
        const folderDocumentIds = await (0, folders_1.getFolderDocumentIds)(id);
        const documents = await Promise.all(folderDocumentIds.map(async (documentId) => (0, documents_1.getDocument)(documentId)));
        res.json({ folder, documents, permissions });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({ message: "Failed to load folder" });
    }
});
router.post("/folders", auth_1.requireAuth, async (req, res) => {
    try {
        const userId = req.user.userId;
        const title = typeof req.body?.title === "string" && req.body.title.trim()
            ? req.body.title.trim()
            : "Untitled folder";
        const parentFolderId = typeof req.body?.parentFolderId === "string" &&
            req.body.parentFolderId.trim()
            ? req.body.parentFolderId.trim()
            : undefined;
        if (parentFolderId) {
            const parent = (0, folders_1.getFolder)(parentFolderId);
            if (!parent) {
                res.status(404).json({ message: "Parent folder not found" });
                return;
            }
            if (!(await (0, entitlements_1.canWriteFolder)(userId, parentFolderId))) {
                res.status(403).json({
                    message: "You need write access on the parent folder to create a subfolder",
                });
                return;
            }
        }
        const folder = (0, folders_1.createFolder)(userId, title, parentFolderId);
        const relations = [
            (0, frontegg_api_1.folderReaderAssignment)(userId, folder.id),
            (0, frontegg_api_1.folderWriterAssignment)(userId, folder.id),
        ];
        if (parentFolderId) {
            relations.push((0, frontegg_api_1.folderParentAssignment)(parentFolderId, folder.id));
        }
        await (0, frontegg_api_1.assignRelations)(relations);
        res.status(201).json({
            folder,
            permissions: { read_folder: true, write_folder: true },
        });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            message: err instanceof Error ? err.message : "Failed to create folder",
        });
    }
});
router.put("/folders/:id", auth_1.requireAuth, async (req, res) => {
    try {
        const userId = req.user.userId;
        const { id } = req.params;
        if (!(await (0, entitlements_1.canWriteFolder)(userId, id))) {
            res.status(403).json({ message: "You cannot edit this folder" });
            return;
        }
        const folder = (0, folders_1.updateFolder)(id, {
            title: typeof req.body?.title === "string" ? req.body.title : undefined,
        });
        if (!folder) {
            res.status(404).json({ message: "Folder not found" });
            return;
        }
        const permissions = await folderPermissions(userId, id);
        res.json({ folder, permissions });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            message: err instanceof Error ? err.message : "Failed to update folder",
        });
    }
});
router.post("/folders/:id/share", auth_1.requireAuth, async (req, res) => {
    try {
        const userId = req.user.userId;
        const { id } = req.params;
        const subjectKey = typeof req.body?.userId === "string" ? req.body.userId.trim() : "";
        const role = req.body?.role === "writer" ? "writer" : "reader";
        if (!subjectKey) {
            res.status(400).json({ message: "userId is required" });
            return;
        }
        if (!(await (0, entitlements_1.canWriteFolder)(userId, id))) {
            res.status(403).json({ message: "Only writers can share this folder" });
            return;
        }
        if (!(0, folders_1.getFolder)(id)) {
            res.status(404).json({ message: "Folder not found" });
            return;
        }
        const assignment = role === "writer"
            ? (0, frontegg_api_1.folderWriterAssignment)(subjectKey, id)
            : (0, frontegg_api_1.folderReaderAssignment)(subjectKey, id);
        await (0, frontegg_api_1.assignRelations)([assignment]);
        res.status(201).json({ ok: true, assignment });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({
            message: err instanceof Error ? err.message : "Failed to share folder",
        });
    }
});
exports.default = router;
