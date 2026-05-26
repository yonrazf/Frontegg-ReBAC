export enum EntityTypeKey {
  USER = "user",
  FOLDER = "folder",
  DOCUMENT = "document",
}

export enum RelationKey {
  PARENT = "parent",
  WRITE_PARENT = "write_parent",
  READER = "reader",
  WRITER = "writer",
}

export enum ActionKey {
  READ_FOLDER = "read_folder",
  WRITE_FOLDER = "write_folder",
  READ_DOCUMENT = "read_doc",
  WRITE_DOCUMENT = "write_doc",
}
