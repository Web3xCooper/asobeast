"use client";

import Link from "next/link";
import { LogOut, Settings, User } from "lucide-react";
import { useTranslations } from "next-intl";
import { PLANS, type AuthUser } from "@asobeast/shared";
import { planInForce } from "@/lib/plan-in-force";
import { ADMIN_ENTRY, ADMIN_TOOLS } from "@/components/admin/admin-links";
import { InterfaceLanguageMenuItem } from "@/components/layout/InterfaceLanguageSelect";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChangePasswordDialog } from "./ChangePasswordDialog";
import { useAuth } from "./use-auth";
import { useSignOut } from "./use-sign-out";

function PlanInForce({ user }: { user: AuthUser }) {
  const nav = useTranslations("navigation");
  const plan = planInForce(user, new Date());
  return (
    <span data-slot="account-plan" className="text-caption font-normal">
      {plan === "free"
        ? nav("freePlan")
        : plan === "trial"
          ? nav("trialPlan")
          : nav("accountPlan", { plan: PLANS[plan].displayName })}
    </span>
  );
}

export function UserMenu() {
  const { user } = useAuth();
  const signOut = useSignOut();
  const t = useTranslations("common");
  const nav = useTranslations("navigation");

  if (!user) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={nav("accountMenu")}>
          <User />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="flex flex-col gap-0.5">
          <span
            title={user.email}
            className="truncate text-dense text-foreground"
          >
            {user.email}
          </span>
          <PlanInForce user={user} />
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="sm:hidden">
          <Link href="/settings">
            <Settings />
            {nav("settings")}
          </Link>
        </DropdownMenuItem>
        <ChangePasswordDialog
          trigger={
            <DropdownMenuItem onSelect={(event) => event.preventDefault()}>
              {nav("changePassword")}
            </DropdownMenuItem>
          }
        />
        <InterfaceLanguageMenuItem />
        {user.platformOperator && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-tick font-normal text-faint-foreground">
              {nav("admin")}
            </DropdownMenuLabel>
            <DropdownMenuItem asChild>
              <Link href={ADMIN_ENTRY.href}>
                <ADMIN_ENTRY.icon />
                {nav("adminArea")}
              </Link>
            </DropdownMenuItem>
            {ADMIN_TOOLS.map(({ href, label, Icon }) => (
              <DropdownMenuItem key={href} asChild>
                <a href={href} target="_blank" rel="noreferrer">
                  <Icon />
                  <span>{nav(label)}</span>
                </a>
              </DropdownMenuItem>
            ))}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={signOut.isPending}
          onSelect={(event) => {
            event.preventDefault();
            signOut.mutate();
          }}
        >
          <LogOut />
          <span>{t("signOut")}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
