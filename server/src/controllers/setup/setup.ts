import { Router } from "express";
import { entitlementsFetch } from "../../frontegg-api";
import { EntityTypeKey, RelationKey, ActionKey } from "../../types";

const router = Router();

async function checkedEntitlementsFetch(
  path: string,
  init?: RequestInit,
): Promise<unknown> {
  const res = await entitlementsFetch(path, init);
  const body = await res.json().catch(() => res.text());
  if (!res.ok) {
    throw new Error(
      `${init?.method ?? "GET"} ${path} failed (${res.status}): ${JSON.stringify(body)}`,
    );
  }
  return body;
}

const ENTITY_TYPES = [
  { key: EntityTypeKey.USER, description: "Application user" },
  { key: EntityTypeKey.FOLDER, description: "A folder that can contain documents" },
  { key: EntityTypeKey.DOCUMENT, description: "A document within a folder" },
] as const;

const RELATIONS: { entityType: EntityTypeKey; relations: { key: RelationKey; subjectEntityKeys: EntityTypeKey[] }[] }[] = [
  {
    entityType: EntityTypeKey.FOLDER,
    relations: [{ key: RelationKey.READER, subjectEntityKeys: [EntityTypeKey.USER] }],
  },
  {
    entityType: EntityTypeKey.DOCUMENT,
    relations: [
      { key: RelationKey.READER, subjectEntityKeys: [EntityTypeKey.USER] },
    ],
  },
  {
    entityType: EntityTypeKey.DOCUMENT,
    relations: [
      { key: RelationKey.PARENT, subjectEntityKeys: [EntityTypeKey.FOLDER] },
    ],
  },
];

type ActionRelation = string | { fromRelation: RelationKey; toAction: ActionKey };

const ACTIONS: { entityType: EntityTypeKey; actions: { key: ActionKey; relationKeys: ActionRelation[] }[] }[] = [
  {
    entityType: EntityTypeKey.FOLDER,
    actions: [{ key: ActionKey.READ_FOLDER, relationKeys: [RelationKey.READER] }],
  },
  {
    entityType: EntityTypeKey.DOCUMENT,
    actions: [
      {
        key: ActionKey.READ_DOCUMENT,
        relationKeys: [
          RelationKey.READER,
          { fromRelation: RelationKey.PARENT, toAction: ActionKey.READ_FOLDER },
        ],
      },
    ],
  },
];

router.post("/setup/entities", async (_req, res) => {
  const results: { step: string; status: string; data?: unknown; error?: string }[] = [];

  try {
    for (const entityType of ENTITY_TYPES) {
      try {
        const data = await checkedEntitlementsFetch("/resources/entity-types/v1", {
          method: "POST",
          body: JSON.stringify(entityType),
        });
        results.push({ step: `entity-type:${entityType.key}`, status: "created", data });
      } catch (err) {
        results.push({
          step: `entity-type:${entityType.key}`,
          status: "error",
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    for (const { entityType, relations } of RELATIONS) {
      const label = relations.map((r) => r.key).join(",");
      try {
        const data = await checkedEntitlementsFetch(
          `/resources/entity-types/v1/${entityType}/relations`,
          { method: "POST", body: JSON.stringify({ relations }) },
        );
        results.push({ step: `relation:${entityType}/${label}`, status: "created", data });
      } catch (err) {
        results.push({
          step: `relation:${entityType}/${label}`,
          status: "error",
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    for (const { entityType, actions } of ACTIONS) {
      const label = actions.map((a) => a.key).join(",");
      try {
        const data = await checkedEntitlementsFetch(
          `/resources/entity-types/v1/${entityType}/actions`,
          { method: "POST", body: JSON.stringify({ actions }) },
        );
        results.push({ step: `action:${entityType}/${label}`, status: "created", data });
      } catch (err) {
        results.push({
          step: `action:${entityType}/${label}`,
          status: "error",
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const hasErrors = results.some((r) => r.status === "error");
    res.status(hasErrors ? 207 : 201).json({ results });
  } catch (err) {
    console.error("Setup failed:", err);
    res.status(500).json({
      message: err instanceof Error ? err.message : "Setup failed",
      results,
    });
  }
});

export default router;
