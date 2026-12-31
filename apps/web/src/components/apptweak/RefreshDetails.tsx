import { useTranslations } from "next-intl";
import type {
  AppTweakErrorCode,
  AppTweakFetchResponse,
  AppTweakRefreshRequestDetail,
} from "@asobeast/shared";
import { LocalTime } from "@/components/layout/LocalTime";
import { appTweakRunning } from "@/lib/queries";

export function refreshErrorLabel(
  t: ReturnType<typeof useTranslations<"apptweak">>,
  code: AppTweakErrorCode,
) {
  return t.has(code) ? t(code) : t("requestError");
}

export function RefreshDetails({ run }: { run: AppTweakFetchResponse }) {
  const t = useTranslations("apptweak");
  const requests = run.requests ?? [];
  const pending = appTweakRunning(run);
  const sent = requests.filter(
    (request) =>
      !request.cacheHit &&
      (request.startedAt || request.upstream || request.unknownCostReason),
  ).length;
  const reason = requests.find(
    (request) => request.unknownCostReason,
  )?.unknownCostReason;
  const unknown = !pending && run.actualCredits === null;
  return (
    <>
      {run.requests && (
        <p>
          <span>
            {sent
              ? t("refreshSent", { count: String(sent) })
              : t("refreshNotSent")}
          </span>
        </p>
      )}
      {run.freshSnapshotCount !== undefined && (
        <p>
          <span>
            {run.freshSnapshotCount
              ? t("refreshSnapshots", {
                  count: String(run.freshSnapshotCount),
                })
              : t("refreshNoSnapshots")}
          </span>
        </p>
      )}
      {run.lastSyncedAt && (
        <p>
          <span>{t("refreshLastSynced")}</span>{" "}
          <LocalTime value={run.lastSyncedAt} />
        </p>
      )}
      {run.actualCredits !== null && (
        <p>
          <span>{t("actualCost")}</span>
          {": "}
          <span>{run.actualCredits}</span>
        </p>
      )}
      {unknown && (
        <div className="space-y-1">
          {run.status !== "reconciliation_required" && (
            <p>
              <span>{t("reconciliation_required")}</span>
            </p>
          )}
          <p className="text-muted-foreground">
            <span>{t(`refreshCostReason.${reason ?? "no_response"}`)}</span>
          </p>
          {run.reservedCredits !== "0" && (
            <p>
              <span>{t("refreshHold", { credits: run.reservedCredits })}</span>
            </p>
          )}
          {run.balanceCheck && (
            <p>
              <span>{t(`refreshBalanceCheck.${run.balanceCheck}`)}</span>
            </p>
          )}
        </div>
      )}
      {run.errorCode && (
        <p role="alert">
          <span>{refreshErrorLabel(t, run.errorCode)}</span>{" "}
          <code>{run.errorCode}</code>
        </p>
      )}
      {requests.length > 0 && (
        <details className="rounded-md border p-2">
          <summary>
            <span>{t("refreshRequestDetails")}</span>
          </summary>
          <ul className="mt-2 max-h-48 space-y-2 overflow-y-auto">
            {requests.map((request) => (
              <RequestDetail key={request.id} request={request} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function RequestDetail({ request }: { request: AppTweakRefreshRequestDetail }) {
  const t = useTranslations("apptweak");
  const { upstream } = request;
  return (
    <li className="space-y-1 border-b pb-2 break-words last:border-b-0 last:pb-0">
      <p>
        <span>
          {t.has(request.endpoint) ? t(request.endpoint) : request.endpoint}
        </span>
        {" · "}
        <span>
          {t.has(request.status) ? t(request.status) : request.status}
        </span>
      </p>
      {request.cacheHit && (
        <p>
          <span>{t("refreshCacheHit")}</span>
        </p>
      )}
      {request.startedAt && (
        <p>
          <span>{t("refreshStarted")}</span>{" "}
          <LocalTime value={request.startedAt} />
        </p>
      )}
      {request.settledAt && (
        <p>
          <span>{t("refreshSettled")}</span>{" "}
          <LocalTime value={request.settledAt} />
        </p>
      )}
      {request.actualCredits !== null && (
        <p>
          <span>{t("actualCost")}</span>
          {": "}
          <span>{request.actualCredits}</span>
        </p>
      )}
      {request.unknownCostReason && (
        <p>
          <span>{t(`refreshCostReason.${request.unknownCostReason}`)}</span>
        </p>
      )}
      {request.errorCode && (
        <p>
          <span>{refreshErrorLabel(t, request.errorCode)}</span>{" "}
          <code>{request.errorCode}</code>
        </p>
      )}
      {upstream && (
        <p className="text-muted-foreground">
          <span>
            {t("refreshUpstreamStatus", { status: String(upstream.status) })}
          </span>
          {[...new Set([upstream.type, upstream.code, upstream.message])]
            .filter(Boolean)
            .map((value) => (
              <span className="block" key={value}>
                {value}
              </span>
            ))}
        </p>
      )}
    </li>
  );
}
