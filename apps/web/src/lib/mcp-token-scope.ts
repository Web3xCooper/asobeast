import { DEFAULT_API_TOKEN_SCOPE, type ApiTokenScope } from "@asobeast/shared";

export function mcpTokenScope(allowChanges: boolean): ApiTokenScope {
  return allowChanges ? "write" : DEFAULT_API_TOKEN_SCOPE;
}

export function mcpTokenNoticeKey(scope: ApiTokenScope) {
  return scope === "write" ? "mcpWriteNotice" : "mcpReadNotice";
}
