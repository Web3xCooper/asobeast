import { localizeError } from "./api/localize-error";
import { ApiError } from "@/lib/api";

export function resendRefusal(error: Error | null): string {
  const envelope = error instanceof ApiError ? error.envelope : null;
  if (envelope?.statusCode === 401)
    return localizeError("Sign in first, then ask for a new link.");
  if (envelope?.statusCode === 429) return envelope.message;
  return localizeError("Could not send a new link. Try again shortly.");
}
