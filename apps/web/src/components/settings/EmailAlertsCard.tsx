"use client";

import { useTranslations } from "next-intl";
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { toast } from "sonner";
import type { EmailAlertItem, EssentialAlertsNeed } from "@asobeast/shared";
import {
  ApiError,
  deleteEmailAlert,
  resendEmailAlertConfirmation,
  testEmailAlert,
  updateEmailAlert,
} from "@/lib/api";
import {
  alertsConfigOptions,
  emailAlertsOptions,
  invalidateEmailAlertMutation,
  seedEmailAlert,
} from "@/lib/queries";
import { awaitsConfirmation, recipientToast } from "./email-alert-recipient";
import {
  AlertChannelCard,
  AlertChannelEmpty,
  AlertChannelList,
} from "./alert-channel/AlertChannelCard";
import { AddEmailAlertDialog } from "./AddEmailAlertDialog";
import type { AlertSubscriptionChange } from "./alert-event-copy";
import { AlertChannelRow } from "./alert-channel/AlertChannelRow";
import { EssentialAlertsNotice } from "./essential-alerts-notice";
import { PanelBody } from "./SettingsPanel";
import { useSharedFlight, useSingleFlight } from "@/lib/single-flight";

const SMTP_VARS = [
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_SECURE",
  "SMTP_USER",
  "SMTP_PASSWORD",
  "SMTP_FROM",
];

function EmailAlertRow({ alert }: { alert: EmailAlertItem }) {
  const t = useTranslations("workspace.settings");
  const queryClient = useQueryClient();

  const toggle = useMutation({
    mutationFn: (active: boolean) => updateEmailAlert(alert.id, { active }),
    onSuccess: () => invalidateEmailAlertMutation(queryClient),
    onError: () => toast.error(t("emailAlertUpdateFailed")),
  });
  const toggleOnce = useSingleFlight(toggle);

  const editEvents = useMutation({
    mutationFn: (change: AlertSubscriptionChange) =>
      updateEmailAlert(alert.id, change),
    onSuccess: (saved) => {
      seedEmailAlert(queryClient, saved);
      invalidateEmailAlertMutation(queryClient);
      toast.success(t("emailAlertRulesSaved"));
    },
    onError: () => toast.error(t("emailAlertRulesSaveFailed")),
  });
  const saveEvents = useSharedFlight(editEvents.mutateAsync);

  const test = useMutation({
    mutationFn: () => testEmailAlert(alert.id),
    onSuccess: (result) => {
      if (result.delivered) {
        toast.success(t("testEmailSent"));
      } else {
        toast.error(t("testEmailFailed"));
      }
    },
    onError: () => toast.error(t("testEmailFailed")),
  });

  const resend = useMutation({
    mutationFn: () => resendEmailAlertConfirmation(alert.id),
    onSuccess: () =>
      toast.success(
        t("confirmationEmailSent", { email: alert.email }),
        recipientToast(alert),
      ),
    onSettled: () => invalidateEmailAlertMutation(queryClient),
    onError: (err) =>
      toast.error(
        err instanceof ApiError
          ? err.envelope.message
          : t("confirmationEmailFailed"),
        recipientToast(alert),
      ),
  });

  const testOnce = useSingleFlight(test);
  const resendOnce = useSingleFlight(resend);

  const remove = useMutation({
    mutationFn: () => deleteEmailAlert(alert.id),
    onSuccess: () => {
      invalidateEmailAlertMutation(queryClient);
      toast.success(t("emailAlertRemoved"));
    },
    onError: () => toast.error(t("emailAlertRemoveFailed")),
  });
  const removeOnce = useSharedFlight(remove.mutateAsync);

  return (
    <AlertChannelRow
      label={alert.email}
      channel="email"
      id={alert.id}
      events={alert.events}
      confirmDrops={alert.confirmDrops === true}
      reviewScores={alert.reviewScores}
      ratingDropTenths={alert.ratingDropTenths}
      rankDropThreshold={alert.rankDropThreshold}
      essential={alert.essential === true}
      awaiting={
        awaitsConfirmation(alert)
          ? {
              pending: resend.isPending,
              onResend: resendOnce,
              unsubscribed: alert.unsubscribed === true,
            }
          : undefined
      }
      active={alert.active}
      activePending={toggle.isPending}
      onActiveChange={toggleOnce}
      confirmTitle={t("deleteEmailAlertTitle")}
      confirmDescription={t("deleteEmailAlertDescription", {
        email: alert.email,
      })}
      testPending={test.isPending}
      onTest={testOnce}
      deletePending={remove.isPending}
      onDelete={removeOnce}
      eventsPending={editEvents.isPending}
      onEventsSave={saveEvents}
    />
  );
}

function SetupHint({ need }: { need: EssentialAlertsNeed | null | undefined }) {
  const translate = useTranslations("workspace.settings");
  return (
    <PanelBody className="text-body text-muted-foreground">
      <p className="font-medium text-foreground">
        {translate("emailAlertsAreDisabled")}
      </p>
      <p>{translate("smtpSetupHelp")}</p>
      <p translate="no" className="font-mono text-caption text-foreground">
        {SMTP_VARS.join(" ")}
      </p>
      <p>
        {translate.rich("smtpRequired", {
          host: (chunks) => (
            <code className="font-mono text-caption">{chunks}</code>
          ),
          from: (chunks) => (
            <code className="font-mono text-caption">{chunks}</code>
          ),
        })}
      </p>
      <EssentialAlertsNotice need={need} />
    </PanelBody>
  );
}

export function EmailAlertsCard() {
  const t = useTranslations("workspace.settings");
  const { data: config } = useSuspenseQuery(alertsConfigOptions);
  const { data } = useSuspenseQuery(emailAlertsOptions);
  const essentialNeed =
    config.essentialAlertsPending === false
      ? undefined
      : config.essentialAlertsNeed;

  return (
    <AlertChannelCard
      title={t("emailChannel")}
      action={config.emailEnabled ? <AddEmailAlertDialog /> : null}
    >
      {config.emailEnabled && essentialNeed ? (
        <PanelBody className="border-b border-border-subtle">
          <EssentialAlertsNotice need={essentialNeed} />
        </PanelBody>
      ) : null}
      {!config.emailEnabled ? (
        <SetupHint need={essentialNeed} />
      ) : data.length === 0 ? (
        <AlertChannelEmpty>
          {essentialNeed === null
            ? t("essentialAlertsEmpty")
            : t("noEmailAlerts")}
        </AlertChannelEmpty>
      ) : (
        <AlertChannelList label={t("configuredEmailAlerts")}>
          {data.map((alert) => (
            <EmailAlertRow key={alert.id} alert={alert} />
          ))}
        </AlertChannelList>
      )}
    </AlertChannelCard>
  );
}
