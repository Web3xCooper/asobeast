"use client";

import {
  AdminError,
  type AdminErrorProps,
} from "@/components/admin/AdminError";

export default function AdminAppsError(props: AdminErrorProps) {
  return <AdminError {...props} section="Apps" />;
}
