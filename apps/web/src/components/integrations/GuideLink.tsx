import { useTranslations } from "next-intl";

export function GuideLink({
  href,
  subject,
  children,
}: {
  href: string;
  subject: string;
  children: string;
}) {
  const translate = useTranslations("workspace.integrations");
  return (
    <a
      aria-label={translate("guideAccessibleName", {
        label: children,
        subject,
      })}
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="inline-flex w-fit items-center rounded-sm text-foreground link-underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <span>{children}</span>
    </a>
  );
}
