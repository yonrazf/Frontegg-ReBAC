"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAuth = requireAuth;
function decodeJwtPayload(token) {
    try {
        const part = token.split(".")[1];
        if (!part)
            return null;
        const json = Buffer.from(part, "base64url").toString("utf8");
        return JSON.parse(json);
    }
    catch {
        return null;
    }
}
function requireAuth(req, res, next) {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
        res.status(401).json({ message: "Missing Authorization bearer token" });
        return;
    }
    const payload = decodeJwtPayload(header.slice(7));
    const userId = payload?.sub ??
        payload?.userId;
    const tenantId = payload?.tenantId ??
        payload?.tenant_id;
    if (!userId || !tenantId) {
        res.status(401).json({ message: "Invalid access token" });
        return;
    }
    req.user = {
        userId,
        tenantId,
        email: payload?.email,
    };
    next();
}
