# ReBAC Sample

This repo showcases Frontegg's ReBAC (relationship-based access control) using the entitlements SDK. The project has two parts:

- **app**:
  - A small docs-style UI to try ReBAC in practice.
  - Users can create folders and documents, edit documents, and share access with other users (read or write on documents; read on folders).
  - Uses `@frontegg/react` for sign-in. Sharing picks users from your Frontegg account.
- **server**:
  - The backend that wires ReBAC into the API. It includes:
    - **Entitlements SDK** (`@frontegg/e10s-client`): Asks the local engine whether a user may perform an action on a resource.
    - **ReBAC engine** (SpiceDB + sync): Stores authorization data and answers permission checks. A sync job keeps it aligned with Frontegg (see [server/README.md](server/README.md)).
    - **Express API**: Creates resources, assigns relations in Frontegg, and only returns data the current user is allowed to see. Auth is a Bearer JWT from the app (decoded in `server/src/auth.ts`).

## Getting started

Backend setup (Docker, env, schema bootstrap) lives in [server/README.md](server/README.md). In short: configure `server/.env`, run `docker compose up -d` in `server/`, start the API with `npm run dev`, then `npm run setup`. Run the app from `app/` with `npm install` and `npm run dev` (configure your Frontegg credentials in `app/src/main.tsx` under contextOptions, see [app/README.md](app/README.md) for more info).

## What the sample app actually does

This is a demo. It is useful for learning the model:

- **Documents**: create, edit, share as reader or writer. No delete API.
- **Folders**: create, rename, nest subfolders, share as reader or writer. Documents can be placed in a folder; read access on the folder can flow down to those documents (see hierarchy below).
- **Nested folders**: create subfolders inside a folder (requires `write_folder` on the parent). The server assigns a folder → folder `parent` relation so `read_folder` / `write_folder` inherit from ancestors per the schema in `setup.ts`.

## ReBAC implementation

The app is organized around **entities** (kinds of things), **relations** (links between them, e.g. "Alice is a reader of this folder"), and **actions** (what someone is allowed to do, e.g. `read_doc`). Permissions are checked for a **user** on a **folder** or **document**—the user is not the resource being protected; folders and documents are.

### User

A user is the subject of a permission check. They gain access through **relations** on a folder or document (for example `reader` or `writer`), or through **hierarchy** when a rule says "inherit from the parent folder."

### Folder

A folder groups documents (and can nest other folders in the schema). When a document is created inside a folder, the server links the folder to the document with a `parent` relation—the folder is the parent, the document is the child.

Read access on a folder is defined like this (from `server/src/controllers/setup/setup.ts`):

```javascript
{
  entityType: EntityTypeKey.FOLDER,
  actions: [
    {
      key: ActionKey.READ_FOLDER,
      relationKeys: [
        RelationKey.READER,
        { fromRelation: RelationKey.PARENT, toAction: ActionKey.READ_FOLDER },
      ],
    },
    {
      key: ActionKey.WRITE_FOLDER,
      relationKeys: [
        RelationKey.WRITER,
        { fromRelation: RelationKey.PARENT, toAction: ActionKey.WRITE_FOLDER },
      ],
    },
  ],
}
```

For each action on a folder:

1. `key` is the permission being granted (e.g. `read_folder`).
2. `relationKeys` lists what grants that permission:
   - A plain entry such as `reader` means: users assigned as readers on this folder get `read_folder`.
   - An object `{ fromRelation, toAction }` is inheritance: if this folder has a `parent` link to another folder, anyone who has `read_folder` on that parent folder also gets `read_folder` here.

Write on folders works the same pattern with `writer` and `write_folder`.

### Document

Documents can be shared directly or inherit from a folder. Read access:

```javascript
{
  entityType: EntityTypeKey.DOCUMENT,
  actions: [
    {
      key: ActionKey.READ_DOCUMENT,
      relationKeys: [
        RelationKey.READER,
        {
          fromRelation: RelationKey.PARENT,
          toAction: ActionKey.READ_FOLDER,
        },
      ],
    },
  ],
}
```

A user with `reader` on the document gets `read_doc`. A user with `read_folder` on the folder linked via `parent` also gets `read_doc` on that document.

Write uses a separate parent link so you can inherit read from every doc in a folder but only inherit write when you choose:

```javascript
{
  key: ActionKey.WRITE_DOCUMENT,
  relationKeys: [
    RelationKey.WRITER,
    {
      fromRelation: RelationKey.WRITE_PARENT,
      toAction: ActionKey.WRITE_FOLDER,
    },
  ],
}
```

On create, the sample only assigns the `parent` link (folder → document), not `write_parent`. So folder read flows to documents after sync; folder write does not flow until you assign `write_parent` or give the user `writer` on the document directly.

## Notes on conditional fromRelation inheritance

`fromRelation` / `{ fromRelation, toAction }` rules are defined per entity type and apply to every instance of that type. You cannot make inheritance conditional per resource (e.g. Document X inherits only read from a folder while Document Y also inherits write) by changing the action schema alone. Hierarchy is always: if this relation tuple exists, follow the arrow—there is no per-document switch for which arrows apply.

Workaround: put conditionality on which relations you assign, not on the arrow definition. Typical patterns: (1) define read inheritance via `parent` → `read_folder` for all documents, and grant write only where needed with a direct `writer` on the document; or (2) use separate relations (`parent` vs `write_parent`) and assign only the tuples you want—Document X gets `parent`, Document Y gets `parent` and `write_parent`—so inherited permissions differ without a conditional schema. The `write_parent` setup in this repo is pattern (2); the demo app uses it in the schema but only assigns `parent` today.
