import { Router } from "express";
import { requireAuth } from "../../auth";
import {
  createDocument,
  getDocument,
  listAllDocuments,
  updateDocument,
} from "../../documents";
import {
  canReadDocument,
  canWriteDocument,
  canWriteFolder,
  listReadableDocumentIdsByUserId,
} from "../../entitlements";
import {
  assignRelations,
  folderDocumentAssignment,
  fronteggErrorResponse,
  syncDocumentFolderParent,
  userWriterAssignment,
  userReaderAssignment,
} from "../../frontegg-api";
import { getFolder } from "../../folders";

const router = Router();

router.get("/documents", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const readableIds = new Set(await listReadableDocumentIdsByUserId(userId));
    console.log("readableIds", readableIds);
    const docs = listAllDocuments().filter((d) => readableIds.has(d.id));
    res.json({ documents: docs });
  } catch (err) {
    console.error(err);
    const { status, body } = fronteggErrorResponse(
      err,
      "Failed to list documents",
    );
    res.status(status).json(body);
  }
});

router.get("/documents/:id", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const doc = getDocument(id);
    if (!doc) {
      res.status(404).json({ message: "Document not found" });
      return;
    }

    const [canRead, canWrite] = await Promise.all([
      canReadDocument(userId, id),
      canWriteDocument(userId, id),
    ]);

    if (!canRead) {
      res.status(403).json({ message: "Access denied" });
      return;
    }

    res.json({
      document: doc,
      permissions: { read_doc: canRead, write_doc: canWrite },
    });
  } catch (err) {
    console.error(err);
    const { status, body } = fronteggErrorResponse(
      err,
      "Failed to load document",
    );
    res.status(status).json(body);
  }
});

router.post("/documents", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const title =
      typeof req.body?.title === "string" && req.body.title.trim()
        ? req.body.title.trim()
        : "Untitled document";
    const folderId =
      typeof req.body?.folderId === "string" && req.body.folderId.trim()
        ? req.body.folderId.trim()
        : undefined;

    if (folderId) {
      if (!getFolder(folderId)) {
        res.status(404).json({ message: "Folder not found" });
        return;
      }
      if (!(await canWriteFolder(userId, folderId))) {
        res.status(403).json({
          message: "You need write access on the folder to add a document",
        });
        return;
      }
    }

    const doc = createDocument(userId, title, folderId);

    const relations = [userWriterAssignment(userId, doc.id)];
    if (folderId) {
      relations.push(folderDocumentAssignment(folderId, doc.id));
    }
    await assignRelations(relations);

    res.status(201).json({
      document: doc,
      permissions: { read_doc: true, write_doc: true },
    });
  } catch (err) {
    console.error(err);
    const { status, body } = fronteggErrorResponse(
      err,
      "Failed to create document",
    );
    res.status(status).json(body);
  }
});

router.patch("/documents/:id/folder", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const doc = getDocument(id);
    if (!doc) {
      res.status(404).json({ message: "Document not found" });
      return;
    }

    const rawFolderId = req.body?.folderId;
    const newFolderId =
      typeof rawFolderId === "string" && rawFolderId.trim()
        ? rawFolderId.trim()
        : null;
    const oldFolderId = doc.folderId ?? null;

    if (oldFolderId === newFolderId) {
      res.json({
        document: doc,
        permissions: { read_doc: true, write_doc: true },
      });
      return;
    }

    if (newFolderId && !getFolder(newFolderId)) {
      res.status(404).json({ message: "Folder not found" });
      return;
    }

    const [canWrite, canWriteTargetFolder] = await Promise.all([
      canWriteDocument(userId, id),
      newFolderId
        ? canWriteFolder(userId, newFolderId)
        : Promise.resolve(true),
    ]);

    if (!canWrite) {
      res.status(403).json({ message: "You cannot move this document" });
      return;
    }
    if (!canWriteTargetFolder) {
      res.status(403).json({
        message: "You need write access on the folder to add a document",
      });
      return;
    }

    await syncDocumentFolderParent(id, newFolderId, oldFolderId);

    const updated = updateDocument(id, { folderId: newFolderId });
    if (!updated) {
      res.status(404).json({ message: "Document not found" });
      return;
    }

    res.json({
      document: updated,
      permissions: { read_doc: true, write_doc: true },
    });
  } catch (err) {
    console.error(err);
    const { status, body } = fronteggErrorResponse(
      err,
      "Failed to move document",
    );
    res.status(status).json(body);
  }
});

router.put("/documents/:id", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    if (!(await canWriteDocument(userId, id))) {
      res.status(403).json({ message: "You cannot edit this document" });
      return;
    }

    const doc = updateDocument(id, {
      title: typeof req.body?.title === "string" ? req.body.title : undefined,
      content:
        typeof req.body?.content === "string" ? req.body.content : undefined,
    });

    if (!doc) {
      res.status(404).json({ message: "Document not found" });
      return;
    }

    res.json({
      document: doc,
      permissions: { read_doc: true, write_doc: true },
    });
  } catch (err) {
    console.error(err);
    const { status, body } = fronteggErrorResponse(
      err,
      "Failed to update document",
    );
    res.status(status).json(body);
  }
});

router.post("/documents/:id/share", requireAuth, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const subjectKey =
      typeof req.body?.userId === "string" ? req.body.userId.trim() : "";
    const role = req.body?.role === "reader" ? "reader" : "writer";

    if (!subjectKey) {
      res.status(400).json({ message: "userId is required" });
      return;
    }

    if (!(await canWriteDocument(userId, id))) {
      res.status(403).json({ message: "Only editors can share this document" });
      return;
    }

    if (!getDocument(id)) {
      res.status(404).json({ message: "Document not found" });
      return;
    }

    const assignment =
      role === "reader"
        ? userReaderAssignment(subjectKey, id)
        : userWriterAssignment(subjectKey, id);

    await assignRelations([assignment]);
    res.status(201).json({ ok: true, assignment });
  } catch (err) {
    console.error(err);
    const { status, body } = fronteggErrorResponse(
      err,
      "Failed to share document",
    );
    res.status(status).json(body);
  }
});

export default router;
