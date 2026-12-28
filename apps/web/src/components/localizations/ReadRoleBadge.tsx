import { useSetupTranslations } from "@/components/onboarding/setup-translate";
import { useTranslations } from "next-intl";
import type {
  LocalizationReader,
  LocalizationReadRole,
} from "@asobeast/shared";
import { Badge } from "@/components/ui/badge";

const ROLE_VARIANT = {
  default: "brand",
  additional: "secondary",
} as const satisfies Record<LocalizationReadRole, "brand" | "secondary">;

export function ReadRoleBadge({
  role,
  prefix,
}: {
  role: LocalizationReadRole;
  prefix?: string;
}) {
  const t = useSetupTranslations();
  const label = t(role === "default" ? "roleDefault" : "roleAdditional");
  return (
    <Badge variant={ROLE_VARIANT[role]}>
      {prefix === undefined
        ? label
        : t("rolePrefixed", { prefix, role: label })}
    </Badge>
  );
}

export function ReaderChips({
  readers,
}: {
  readers: readonly LocalizationReader[];
}) {
  const translate = useTranslations("metadata");
  if (readers.length === 0) {
    return (
      <Badge variant="outline">
        {translate("readRoleBadge.notReadInYourMarkets")}
      </Badge>
    );
  }
  return (
    <>
      {readers.map((reader) => (
        <ReadRoleBadge
          key={reader.country}
          role={reader.role}
          prefix={reader.country.toUpperCase()}
        />
      ))}
    </>
  );
}
