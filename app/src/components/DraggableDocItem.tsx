import type { Document } from "../api";

const DOC_DRAG_TYPE = "application/x-doc-id";

export function getDraggedDocId(dataTransfer: DataTransfer): string | null {
  const id = dataTransfer.getData(DOC_DRAG_TYPE);
  return id || null;
}

type DraggableDocItemProps = {
  doc: Document;
  selectedId: string | null;
  openDocument: (id: string) => void;
};

export function DraggableDocItem({
  doc,
  selectedId,
  openDocument,
}: DraggableDocItemProps) {
  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(DOC_DRAG_TYPE, doc.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      className={selectedId === doc.id ? "doc-item active" : "doc-item"}
      onClick={() => openDocument(doc.id)}
    >
      <span className="doc-title">{doc.title}</span>
      <span className="doc-meta">{doc.id}</span>
    </button>
  );
}
