import { useAdminText } from "@/lib/admin-text";
import Link from "next/link";
import { adminHref } from "@/lib/admin-sections";
import type { AdminNoun } from "./admin-search";

export function ListLimitNote({
  shown,
  total,
  noun,
}: {
  shown: number;
  total: number;
  noun: AdminNoun;
}) {
  const { t, n } = useAdminText();
  if (total <= shown) return null;

  return (
    <p className="text-dense text-muted-foreground">
      {t.rich(`list.${noun}.limit`, {
        shown: n(shown),
        total: n(total),
        link: (chunks) => (
          <Link
            href={adminHref("workspaces")}
            className="font-medium text-foreground link-underline"
          >
            {chunks}
          </Link>
        ),
      })}
    </p>
  );
}
