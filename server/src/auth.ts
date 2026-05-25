import type { Request, Response, NextFunction } from "express";

export type AuthUser = {
  userId: string;
  tenantId: string;
  email?: string;
};

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const json = Buffer.from(part, "base64url").toString("utf8");
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ message: "Missing Authorization bearer token" });
    return;
  }

  const payload = decodeJwtPayload(header.slice(7));
  const userId =
    (payload?.sub as string | undefined) ??
    (payload?.userId as string | undefined);
  const tenantId =
    (payload?.tenantId as string | undefined) ??
    (payload?.tenant_id as string | undefined);

  if (!userId || !tenantId) {
    res.status(401).json({ message: "Invalid access token" });
    return;
  }

  req.user = {
    userId,
    tenantId,
    email: payload?.email as string | undefined,
  };
  next();
}
