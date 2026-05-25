import {
  EntitlementsClientFactory,
  FGASubjectContext,
  RequestContextType,
} from "@frontegg/e10s-client";
import { assertEngineConfig, config } from "./config";
import { ActionKey, EntityTypeKey } from "./types";

assertEngineConfig();

export const e10sClient = EntitlementsClientFactory.create({
  engineEndpoint: config.engineEndpoint,
  engineToken: config.engineToken,
});

export function userSubject(userId: string): FGASubjectContext {
  return { entityType: EntityTypeKey.USER, key: userId };
}

export async function canReadDocument(
  userId: string,
  documentId: string,
): Promise<boolean> {
  const result = await e10sClient.isEntitledTo(userSubject(userId), {
    type: RequestContextType.Entity,
    entityType: EntityTypeKey.DOCUMENT,
    key: documentId,
    action: ActionKey.READ_DOCUMENT,
  });
  return Boolean(result.result);
}

export async function canWriteDocument(
  userId: string,
  documentId: string,
): Promise<boolean> {
  const result = await e10sClient.isEntitledTo(userSubject(userId), {
    type: RequestContextType.Entity,
    entityType: EntityTypeKey.DOCUMENT,
    key: documentId,
    action: ActionKey.WRITE_DOCUMENT,
  });
  return Boolean(result.result);
}

export async function listReadableDocumentIdsByUserId(
  userId: string,
): Promise<string[]> {
  const response = await e10sClient.lookupTargetEntities({
    entityType: EntityTypeKey.USER,
    entityId: userId,
    TargetEntityType: EntityTypeKey.DOCUMENT,
    action: ActionKey.READ_DOCUMENT,
    limit: 100,
  });
  console.log("look up documnets available to user ", userId);
  console.log(response);

  return response.targets
    .filter((t) => t.permissionship !== "NO_PERMISSION")
    .map((t) => t.TargetEntityId);
}

export async function listReadableDocumentIdsByFolderId(
  folderId: string,
): Promise<string[]> {
  const response = await e10sClient.lookupTargetEntities({
    entityType: EntityTypeKey.FOLDER,
    entityId: folderId,
    TargetEntityType: EntityTypeKey.DOCUMENT,
    action: ActionKey.READ_DOCUMENT,
  });
  return response.targets
    .filter((t) => t.permissionship !== "NO_PERMISSION")
    .map((t) => t.TargetEntityId);
}
export async function canAccessFolder(
  userId: string,
  folderId: string,
): Promise<boolean> {
  const result = await e10sClient.isEntitledTo(userSubject(userId), {
    type: RequestContextType.Entity,
    entityType: EntityTypeKey.FOLDER,
    key: folderId,
    action: ActionKey.READ_FOLDER,
  });
  return Boolean(result.result);
}

export async function listReadableFolderIds(userId: string): Promise<string[]> {
  const response = await e10sClient.lookupTargetEntities({
    entityType: EntityTypeKey.USER,
    entityId: userId,
    TargetEntityType: EntityTypeKey.FOLDER,
    action: ActionKey.READ_FOLDER,
    limit: 100,
  });

  return response.targets
    .filter((t) => t.permissionship !== "NO_PERMISSION")
    .map((t) => t.TargetEntityId);
}
