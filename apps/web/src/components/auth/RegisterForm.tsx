"use client";

import { useTranslations } from "next-intl";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useQueryState } from "nuqs";
import { register } from "@/lib/api";
import { entryDestination } from "@/lib/auth-routes";
import { planParam } from "@/lib/search-params";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@asobeast/shared";
import {
  PASSWORD_MOSTLY_SPACES,
  PASSWORD_TOO_LONG,
  passwordError,
} from "@/lib/password";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  authFieldError,
  fieldErrorProps,
  type AuthFieldError,
} from "./field-error";
import { AuthCard, AuthPanel, INLINE_LINK } from "./AuthCard";
import { FieldErrorMessage } from "./FieldErrorMessage";
import { LegalConsent } from "./LegalConsent";
import { PasswordField } from "./PasswordField";
import { SessionNotKeptAlert } from "./SessionNotKeptAlert";
import { useSessionEntry } from "./use-session-entry";
import { useSingleFlight } from "@/lib/single-flight";

export function RegisterForm({ billing }: { billing: boolean }) {
  const t = useTranslations("common");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<AuthFieldError | null>(null);
  const [plan] = useQueryState("plan", planParam);

  const { mutation, sessionDropped } = useSessionEntry({
    establish: () =>
      register({
        email,
        password,
        name: name.trim() === "" ? undefined : name.trim(),
      }),
    destination: (user) => entryDestination(user, plan),
    onFailure: (err) => setError(authFieldError(err, t("createAccountFailed"))),
  });
  const submitOnce = useSingleFlight(mutation);
  const locked = mutation.isPending || mutation.isSuccess || sessionDropped;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked) return;
    setError(null);
    const problem = passwordError(password);
    if (problem) {
      const message =
        problem === PASSWORD_MOSTLY_SPACES
          ? t("passwordSpaces", { min: String(PASSWORD_MIN_LENGTH) })
          : problem === PASSWORD_TOO_LONG
            ? t("passwordLong", { max: String(PASSWORD_MAX_LENGTH) })
            : t("passwordShort", { min: String(PASSWORD_MIN_LENGTH) });
      setError({ field: "password", message });
      return;
    }
    submitOnce();
  }

  return (
    <AuthCard
      title={t("createAccount")}
      footer={
        <>
          {t("alreadyRegistered")}{" "}
          <Link href="/login" className={INLINE_LINK}>
            {t("signIn")}
          </Link>
        </>
      }
    >
      {sessionDropped ? (
        <SessionNotKeptAlert outcome={t("accountCreated")} offerSignIn />
      ) : null}
      <AuthPanel>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">{t("optionalName")}</Label>
            <Input
              id="name"
              name="name"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">{t("email")}</Label>
            <Input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              spellCheck={false}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              {...fieldErrorProps(error, "email", "email-error")}
              required
            />
            <FieldErrorMessage error={error} field="email" id="email-error" />
          </div>
          <PasswordField
            label={t("password")}
            autoComplete="new-password"
            value={password}
            onChange={setPassword}
            hint={t("passwordHint", { min: String(PASSWORD_MIN_LENGTH) })}
            error={error?.field === "password" ? error.message : null}
          />
          <FieldErrorMessage error={error} field="form" id="form-error" />
          <Button type="submit" size="lg" aria-disabled={locked || undefined}>
            {mutation.isPending ? <Loader2 className="animate-spin" /> : null}
            {t("createAccount")}
          </Button>
          {billing ? <LegalConsent /> : null}
        </form>
      </AuthPanel>
    </AuthCard>
  );
}
