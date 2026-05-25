"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assignRelations = assignRelations;
exports.unassignRelations = unassignRelations;
exports.userEditorAssignment = userEditorAssignment;
exports.userViewerAssignment = userViewerAssignment;
const config_1 = require("./config");
let cachedVendorToken = null;
async function getVendorToken() {
    if (cachedVendorToken &&
        cachedVendorToken.expiresAt > Date.now() + 60000) {
        return cachedVendorToken.token;
    }
    const res = await fetch(`${config_1.config.fronteggBaseUrl}/identity/resources/auth/v1/user/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            clientId: config_1.config.fronteggM2mClientId,
            secret: config_1.config.fronteggM2mSecret,
        }),
    });
    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Frontegg vendor token failed (${res.status}): ${text}`);
    }
    const data = (await res.json());
    cachedVendorToken = {
        token: data.token,
        expiresAt: Date.now() + (data.expiresIn ?? 3600) * 1000,
    };
    return data.token;
}
async function entitlementsFetch(path, init) {
    const token = await getVendorToken();
    const base = config_1.config.entitlementsApiBase.replace(/\/$/, "");
    return fetch(`${base}${path}`, {
        ...init,
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            ...init?.headers,
        },
    });
}
async function assignRelations(assignments) {
    const res = await entitlementsFetch("/resources/relations/v1/assign", {
        method: "POST",
        body: JSON.stringify({ assignments }),
    });
    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Assign relations failed (${res.status}): ${text}`);
    }
}
async function unassignRelations(assignments) {
    const res = await entitlementsFetch("/resources/relations/v1/unassign", {
        method: "POST",
        body: JSON.stringify({ assignments }),
    });
    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Unassign relations failed (${res.status}): ${text}`);
    }
}
function userEditorAssignment(userId, documentId) {
    return {
        subjectEntityTypeKey: "user",
        subjectKey: userId,
        relationKey: "editor",
        targetEntityTypeKey: "document",
        targetKey: documentId,
    };
}
function userViewerAssignment(userId, documentId) {
    return {
        subjectEntityTypeKey: "user",
        subjectKey: userId,
        relationKey: "viewer",
        targetEntityTypeKey: "document",
        targetKey: documentId,
    };
}
