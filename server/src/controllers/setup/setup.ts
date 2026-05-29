import { Router } from "express";
import {
  entitlementsFetch,
  FronteggApiError,
  fronteggErrorResponse,
  getFronteggTraceId,
} from "../../frontegg-api";
import { EntityTypeKey, RelationKey, ActionKey } from "../../types";

const router = Router();

function setupStepError(err: unknown): {
  error: string;
  fronteggTraceId?: string;
} {
  return {
    error: err instanceof Error ? err.message : String(err),
    ...(err instanceof FronteggApiError && err.fronteggTraceId
      ? { fronteggTraceId: err.fronteggTraceId }
      : {}),
  };
}

async function checkedEntitlementsFetch(
  path: string,
  init?: RequestInit,
): Promise<unknown> {
  const res = await entitlementsFetch(path, init);
  const body = await res.json().catch(() => res.text());
  if (!res.ok) {
    const bodyStr =
      typeof body === "string" ? body : JSON.stringify(body);
    throw new FronteggApiError(
      `${init?.method ?? "GET"} ${path} failed (${res.status}): ${bodyStr}`,
      res.status,
      bodyStr,
      getFronteggTraceId(res),
    );
  }
  return body;
}

const ENTITY_TYPES = [
  { key: EntityTypeKey.USER, description: "Application user" },
  {
    key: EntityTypeKey.FOLDER,
    description: "A folder that can contain documents",
  },
  { key: EntityTypeKey.DOCUMENT, description: "A document within a folder" },
] as const;

const RELATIONS: {
  entityType: EntityTypeKey;
  relations: { key: RelationKey; subjectEntityKeys: EntityTypeKey[] }[];
}[] = [
  {
    entityType: EntityTypeKey.FOLDER,
    relations: [
      { key: RelationKey.READER, subjectEntityKeys: [EntityTypeKey.USER] },
      { key: RelationKey.WRITER, subjectEntityKeys: [EntityTypeKey.USER] },
    ],
  },
  {
    entityType: EntityTypeKey.FOLDER,
    relations: [
      { key: RelationKey.PARENT, subjectEntityKeys: [EntityTypeKey.FOLDER] },
    ],
  },
  {
    entityType: EntityTypeKey.DOCUMENT,
    relations: [
      { key: RelationKey.READER, subjectEntityKeys: [EntityTypeKey.USER] },
      { key: RelationKey.WRITER, subjectEntityKeys: [EntityTypeKey.USER] },
    ],
  },
  {
    entityType: EntityTypeKey.DOCUMENT,
    relations: [
      { key: RelationKey.PARENT, subjectEntityKeys: [EntityTypeKey.FOLDER] },
      {
        key: RelationKey.WRITE_PARENT,
        subjectEntityKeys: [EntityTypeKey.FOLDER],
      },
    ],
  },
];

type ActionRelation =
  | string
  | { fromRelation: RelationKey; toAction: ActionKey };

const ACTIONS: {
  entityType: EntityTypeKey;
  actions: { key: ActionKey; relationKeys: ActionRelation[] }[];
}[] = [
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
          {
            fromRelation: RelationKey.PARENT,
            toAction: ActionKey.WRITE_FOLDER,
          },
        ],
      },
    ],
  },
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
      {
        key: ActionKey.WRITE_DOCUMENT,
        relationKeys: [
          RelationKey.WRITER,
          {
            fromRelation: RelationKey.WRITE_PARENT,
            toAction: ActionKey.WRITE_FOLDER,
          },
        ],
      },
    ],
  },
];

router.post("/setup/entities", async (_req, res) => {
  const results: {
    step: string;
    status: string;
    data?: unknown;
    error?: string;
  }[] = [];

  try {
    for (const entityType of ENTITY_TYPES) {
      try {
        const data = await checkedEntitlementsFetch(
          "/resources/entity-types/v1",
          {
            method: "POST",
            body: JSON.stringify(entityType),
          },
        );
        results.push({
          step: `entity-type:${entityType.key}`,
          status: "created",
          data,
        });
      } catch (err) {
        results.push({
          step: `entity-type:${entityType.key}`,
          status: "error",
          ...setupStepError(err),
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
        results.push({
          step: `relation:${entityType}/${label}`,
          status: "created",
          data,
        });
      } catch (err) {
        results.push({
          step: `relation:${entityType}/${label}`,
          status: "error",
          ...setupStepError(err),
        });
      }
    }

    // Step 1: Create all actions with only direct (string) relation keys.
    // Arrow relations are stripped so self-referential actions don't fail
    // validation (the target action doesn't exist yet at creation time).
    for (const { entityType, actions } of ACTIONS) {
      const baseActions = actions.map((a) => ({
        key: a.key,
        relationKeys: a.relationKeys.filter(
          (r): r is string => typeof r === "string",
        ),
      }));
      const label = baseActions.map((a) => a.key).join(",");
      try {
        const data = await checkedEntitlementsFetch(
          `/resources/entity-types/v1/${entityType}/actions`,
          { method: "POST", body: JSON.stringify({ actions: baseActions }) },
        );
        results.push({
          step: `action:${entityType}/${label}`,
          status: "created",
          data,
        });
      } catch (err) {
        results.push({
          step: `action:${entityType}/${label}`,
          status: "error",
          ...setupStepError(err),
        });
      }
    }

    // Step 2: PATCH any action that has arrow relation keys to add them now
    // that all actions exist across all entity types.
    for (const { entityType, actions } of ACTIONS) {
      for (const action of actions) {
        const hasArrows = action.relationKeys.some(
          (r) => typeof r !== "string",
        );
        if (!hasArrows) continue;
        try {
          const data = await checkedEntitlementsFetch(
            `/resources/entity-types/v1/${entityType}/actions/${action.key}`,
            {
              method: "PATCH",
              body: JSON.stringify({ relationKeys: action.relationKeys }),
            },
          );
          results.push({
            step: `action-patch:${entityType}/${action.key}`,
            status: "updated",
            data,
          });
        } catch (err) {
          results.push({
            step: `action-patch:${entityType}/${action.key}`,
            status: "error",
            ...setupStepError(err),
          });
        }
      }
    }

    const hasErrors = results.some((r) => r.status === "error");
    res.status(hasErrors ? 207 : 201).json({ results });
  } catch (err) {
    console.error("Setup failed:", err);
    const { status, body } = fronteggErrorResponse(err, "Setup failed");
    res.status(status).json({ ...body, results });
  }
});

export default router;
