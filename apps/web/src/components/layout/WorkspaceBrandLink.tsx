"use client";

import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/auth/use-auth";
import { PRODUCT_NAME } from "@/lib/brand";
import { workspaceBrandingOptions } from "@/lib/queries";

export function WorkspaceBrandLink() {
  const { user } = useAuth();
  const pathname = usePathname();
  const branding = useQuery({
    ...workspaceBrandingOptions(user?.id ?? ""),
    enabled: Boolean(user),
  });
  const name = (user ? branding.data?.name : null) ?? PRODUCT_NAME;
  const logo = user ? branding.data?.logo : null;

  useEffect(() => {
    document.title = name;
    return () => {
      document.title = PRODUCT_NAME;
    };
  }, [name, pathname]);

  return (
    <Link
      href="/"
      aria-label={name}
      className="flex items-center gap-2 rounded-md p-2 text-heading focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none group-data-[collapsible=icon]:p-1.5"
    >
      <Image
        src={logo ?? "/brand/mark.png"}
        alt=""
        width={24}
        height={24}
        unoptimized={Boolean(logo)}
        priority={!logo}
        className="size-6 shrink-0 rounded-[6px] object-contain"
      />
      <span
        dir="auto"
        translate="no"
        className="truncate group-data-[collapsible=icon]:hidden"
      >
        {name}
      </span>
    </Link>
  );
}
