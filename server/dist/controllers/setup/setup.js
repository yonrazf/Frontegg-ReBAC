"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const frontegg_api_1 = require("../../frontegg-api");
const types_1 = require("../../types");
const router = (0, express_1.Router)();
async function checkedEntitlementsFetch(path, init) {
    const res = await (0, frontegg_api_1.entitlementsFetch)(path, init);
    const body = await res.json().catch(() => res.text());
    if (!res.ok) {
        throw new Error(`${init?.method ?? "GET"} ${path} failed (${res.status}): ${JSON.stringify(body)}`);
    }
    return body;
}
const ENTITY_TYPES = [
    { key: types_1.EntityTypeKey.USER, description: "Application user" },
    {
        key: types_1.EntityTypeKey.FOLDER,
        description: "A folder that can contain documents",
    },
    { key: types_1.EntityTypeKey.DOCUMENT, description: "A document within a folder" },
];
const RELATIONS = [
    {
        entityType: types_1.EntityTypeKey.FOLDER,
        relations: [
            { key: types_1.RelationKey.READER, subjectEntityKeys: [types_1.EntityTypeKey.USER] },
            { key: types_1.RelationKey.WRITER, subjectEntityKeys: [types_1.EntityTypeKey.USER] },
        ],
    },
    {
        entityType: types_1.EntityTypeKey.FOLDER,
        relations: [
            { key: types_1.RelationKey.PARENT, subjectEntityKeys: [types_1.EntityTypeKey.FOLDER] },
        ],
    },
    {
        entityType: types_1.EntityTypeKey.DOCUMENT,
        relations: [
            { key: types_1.RelationKey.READER, subjectEntityKeys: [types_1.EntityTypeKey.USER] },
            { key: types_1.RelationKey.WRITER, subjectEntityKeys: [types_1.EntityTypeKey.USER] },
        ],
    },
    {
        entityType: types_1.EntityTypeKey.DOCUMENT,
        relations: [
            { key: types_1.RelationKey.PARENT, subjectEntityKeys: [types_1.EntityTypeKey.FOLDER] },
            {
                key: types_1.RelationKey.WRITE_PARENT,
                subjectEntityKeys: [types_1.EntityTypeKey.FOLDER],
            },
        ],
    },
];
const ACTIONS = [
    {
        entityType: types_1.EntityTypeKey.FOLDER,
        actions: [
            {
                key: types_1.ActionKey.READ_FOLDER,
                relationKeys: [
                    types_1.RelationKey.READER,
                    { fromRelation: types_1.RelationKey.PARENT, toAction: types_1.ActionKey.READ_FOLDER },
                ],
            },
            {
                key: types_1.ActionKey.WRITE_FOLDER,
                relationKeys: [
                    types_1.RelationKey.WRITER,
                    {
                        fromRelation: types_1.RelationKey.PARENT,
                        toAction: types_1.ActionKey.WRITE_FOLDER,
                    },
                ],
            },
        ],
    },
    {
        entityType: types_1.EntityTypeKey.DOCUMENT,
        actions: [
            {
                key: types_1.ActionKey.READ_DOCUMENT,
                relationKeys: [
                    types_1.RelationKey.READER,
                    {
                        fromRelation: types_1.RelationKey.PARENT,
                        toAction: types_1.ActionKey.READ_FOLDER,
                    },
                ],
            },
            {
                key: types_1.ActionKey.WRITE_DOCUMENT,
                relationKeys: [
                    types_1.RelationKey.WRITER,
                    {
                        fromRelation: types_1.RelationKey.WRITE_PARENT,
                        toAction: types_1.ActionKey.WRITE_FOLDER,
                    },
                ],
            },
        ],
    },
];
router.post("/setup/entities", async (_req, res) => {
    const results = [];
    try {
        for (const entityType of ENTITY_TYPES) {
            try {
                const data = await checkedEntitlementsFetch("/resources/entity-types/v1", {
                    method: "POST",
                    body: JSON.stringify(entityType),
                });
                results.push({
                    step: `entity-type:${entityType.key}`,
                    status: "created",
                    data,
                });
            }
            catch (err) {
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
                const data = await checkedEntitlementsFetch(`/resources/entity-types/v1/${entityType}/relations`, { method: "POST", body: JSON.stringify({ relations }) });
                results.push({
                    step: `relation:${entityType}/${label}`,
                    status: "created",
                    data,
                });
            }
            catch (err) {
                results.push({
                    step: `relation:${entityType}/${label}`,
                    status: "error",
                    error: err instanceof Error ? err.message : String(err),
                });
            }
        }
        // Step 1: Create all actions with only direct (string) relation keys.
        // Arrow relations are stripped so self-referential actions don't fail
        // validation (the target action doesn't exist yet at creation time).
        for (const { entityType, actions } of ACTIONS) {
            const baseActions = actions.map((a) => ({
                key: a.key,
                relationKeys: a.relationKeys.filter((r) => typeof r === "string"),
            }));
            const label = baseActions.map((a) => a.key).join(",");
            try {
                const data = await checkedEntitlementsFetch(`/resources/entity-types/v1/${entityType}/actions`, { method: "POST", body: JSON.stringify({ actions: baseActions }) });
                results.push({
                    step: `action:${entityType}/${label}`,
                    status: "created",
                    data,
                });
            }
            catch (err) {
                results.push({
                    step: `action:${entityType}/${label}`,
                    status: "error",
                    error: err instanceof Error ? err.message : String(err),
                });
            }
        }
        // Step 2: PATCH any action that has arrow relation keys to add them now
        // that all actions exist across all entity types.
        for (const { entityType, actions } of ACTIONS) {
            for (const action of actions) {
                const hasArrows = action.relationKeys.some((r) => typeof r !== "string");
                if (!hasArrows)
                    continue;
                try {
                    const data = await checkedEntitlementsFetch(`/resources/entity-types/v1/${entityType}/actions/${action.key}`, {
                        method: "PATCH",
                        body: JSON.stringify({ relationKeys: action.relationKeys }),
                    });
                    results.push({
                        step: `action-patch:${entityType}/${action.key}`,
                        status: "updated",
                        data,
                    });
                }
                catch (err) {
                    results.push({
                        step: `action-patch:${entityType}/${action.key}`,
                        status: "error",
                        error: err instanceof Error ? err.message : String(err),
                    });
                }
            }
        }
        const hasErrors = results.some((r) => r.status === "error");
        res.status(hasErrors ? 207 : 201).json({ results });
    }
    catch (err) {
        console.error("Setup failed:", err);
        res.status(500).json({
            message: err instanceof Error ? err.message : "Setup failed",
            results,
        });
    }
});
exports.default = router;
