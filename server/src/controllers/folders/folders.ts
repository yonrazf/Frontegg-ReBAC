import { Router } from "express";
import { requireAuth } from "../../auth";
import { canAccessFolder, listReadableFolderIds } from "../../entitlements";
import { getDocument } from "../../documents";
import {
  createFolder,
  getFolder,
  getFolderDocumentIds,
  listAllFolders,
  updateFolder,
} from "../../folders";
import { assignRelations, folderReaderAssignment } from "../../frontegg-api";

const router = Router();

router.get("/folders", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const readableIds = new Set(await listReadableFolderIds(userId));
    const folders = listAllFolders().filter((f) => readableIds.has(f.id));
    res.json({ folders });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to list folders" });
  }
});

router.get("/folders/:id", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const folder = getFolder(id);
    if (!folder) {
      res.status(404).json({ message: "Folder not found" });
      return;
    }
    const canRead = await canAccessFolder(userId, id);
    if (!canRead) {
      res.status(403).json({ message: "Access denied" });
      return;
    }
    const folderDocumentIds = await getFolderDocumentIds(id);
    const documents = await Promise.all(
      folderDocumentIds.map(async (documentId) => getDocument(documentId)),
    );
    res.json({ folder, documents, permissions: { read: canRead } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load folder" });
  }
});

router.post("/folders", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const title =
      typeof req.body?.title === "string" && req.body.title.trim()
        ? req.body.title.trim()
        : "Untitled folder";

    const folder = createFolder(userId, title);
    await assignRelations([folderReaderAssignment(userId, folder.id)]);

    res.status(201).json({ folder, permissions: { read_folder: true } });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      message: err instanceof Error ? err.message : "Failed to create folder",
    });
  }
});

router.put("/folders/:id", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    if (!(await canAccessFolder(userId, id))) {
      res.status(403).json({ message: "Access denied" });
      return;
    }

    const folder = updateFolder(id, {
      title: typeof req.body?.title === "string" ? req.body.title : undefined,
    });

    if (!folder) {
      res.status(404).json({ message: "Folder not found" });
      return;
    }

    res.json({ folder, permissions: { read_folder: true } });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      message: err instanceof Error ? err.message : "Failed to update folder",
    });
  }
});

router.post("/folders/:id/share", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const subjectKey =
      typeof req.body?.userId === "string" ? req.body.userId.trim() : "";

    if (!subjectKey) {
      res.status(400).json({ message: "userId is required" });
      return;
    }

    if (!(await canAccessFolder(userId, id))) {
      res.status(403).json({ message: "Access denied" });
      return;
    }

    if (!getFolder(id)) {
      res.status(404).json({ message: "Folder not found" });
      return;
    }

    const assignment = folderReaderAssignment(subjectKey, id);
    await assignRelations([assignment]);
    res.status(201).json({ ok: true, assignment });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      message: err instanceof Error ? err.message : "Failed to share folder",
    });
  }
});

export default router;
