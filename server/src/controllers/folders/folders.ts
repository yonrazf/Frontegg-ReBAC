import { Router } from "express";
import { requireAuth } from "../../auth";
import {
  canAccessFolder,
  canWriteFolder,
  listReadableFolderIds,
} from "../../entitlements";
import { getDocument } from "../../documents";
import {
  createFolder,
  getFolder,
  getFolderDocumentIds,
  listAllFolders,
  updateFolder,
} from "../../folders";
import {
  assignRelations,
  folderParentAssignment,
  folderReaderAssignment,
  folderWriterAssignment,
  fronteggErrorResponse,
} from "../../frontegg-api";

const router = Router();

async function folderPermissions(userId: string, folderId: string) {
  const [read_folder, write_folder] = await Promise.all([
    canAccessFolder(userId, folderId),
    canWriteFolder(userId, folderId),
  ]);
  return { read_folder, write_folder };
}

router.get("/folders", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const readableIds = new Set(await listReadableFolderIds(userId));
    const folders = listAllFolders().filter((f) => readableIds.has(f.id));
    const withPermissions = await Promise.all(
      folders.map(async (folder) => ({
        ...folder,
        permissions: await folderPermissions(userId, folder.id),
      })),
    );
    res.json({ folders: withPermissions });
  } catch (err) {
    console.error(err);
    const { status, body } = fronteggErrorResponse(err, "Failed to list folders");
    res.status(status).json(body);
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
    const permissions = await folderPermissions(userId, id);
    if (!permissions.read_folder) {
      res.status(403).json({ message: "Access denied" });
      return;
    }
    const folderDocumentIds = await getFolderDocumentIds(id);
    const documents = await Promise.all(
      folderDocumentIds.map(async (documentId) => getDocument(documentId)),
    );
    res.json({ folder, documents, permissions });
  } catch (err) {
    console.error(err);
    const { status, body } = fronteggErrorResponse(err, "Failed to load folder");
    res.status(status).json(body);
  }
});

router.post("/folders", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const title =
      typeof req.body?.title === "string" && req.body.title.trim()
        ? req.body.title.trim()
        : "Untitled folder";
    const parentFolderId =
      typeof req.body?.parentFolderId === "string" &&
      req.body.parentFolderId.trim()
        ? req.body.parentFolderId.trim()
        : undefined;

    if (parentFolderId) {
      const parent = getFolder(parentFolderId);
      if (!parent) {
        res.status(404).json({ message: "Parent folder not found" });
        return;
      }
      if (!(await canWriteFolder(userId, parentFolderId))) {
        res.status(403).json({
          message: "You need write access on the parent folder to create a subfolder",
        });
        return;
      }
    }

    const folder = createFolder(userId, title, parentFolderId);
    const relations = [
      folderReaderAssignment(userId, folder.id),
      folderWriterAssignment(userId, folder.id),
    ];
    if (parentFolderId) {
      relations.push(folderParentAssignment(parentFolderId, folder.id));
    }
    await assignRelations(relations);

    res.status(201).json({
      folder,
      permissions: { read_folder: true, write_folder: true },
    });
  } catch (err) {
    console.error(err);
    const { status, body } = fronteggErrorResponse(
      err,
      "Failed to create folder",
    );
    res.status(status).json(body);
  }
});

router.put("/folders/:id", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    if (!(await canWriteFolder(userId, id))) {
      res.status(403).json({ message: "You cannot edit this folder" });
      return;
    }

    const folder = updateFolder(id, {
      title: typeof req.body?.title === "string" ? req.body.title : undefined,
    });

    if (!folder) {
      res.status(404).json({ message: "Folder not found" });
      return;
    }

    const permissions = await folderPermissions(userId, id);
    res.json({ folder, permissions });
  } catch (err) {
    console.error(err);
    const { status, body } = fronteggErrorResponse(
      err,
      "Failed to update folder",
    );
    res.status(status).json(body);
  }
});

router.post("/folders/:id/share", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const subjectKey =
      typeof req.body?.userId === "string" ? req.body.userId.trim() : "";
    const role = req.body?.role === "writer" ? "writer" : "reader";

    if (!subjectKey) {
      res.status(400).json({ message: "userId is required" });
      return;
    }

    if (!(await canWriteFolder(userId, id))) {
      res.status(403).json({ message: "Only writers can share this folder" });
      return;
    }

    if (!getFolder(id)) {
      res.status(404).json({ message: "Folder not found" });
      return;
    }

    const assignment =
      role === "writer"
        ? folderWriterAssignment(subjectKey, id)
        : folderReaderAssignment(subjectKey, id);
    await assignRelations([assignment]);
    res.status(201).json({ ok: true, assignment });
  } catch (err) {
    console.error(err);
    const { status, body } = fronteggErrorResponse(
      err,
      "Failed to share folder",
    );
    res.status(status).json(body);
  }
});

export default router;
