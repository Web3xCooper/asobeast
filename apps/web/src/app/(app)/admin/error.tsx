"use client";

import {
  AdminError,
  type AdminErrorProps,
} from "@/components/admin/AdminError";

export default function AdminOverviewError(props: AdminErrorProps) {
  return <AdminError {...props} section="Overview" />;
}
