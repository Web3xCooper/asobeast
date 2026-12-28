"use client";

import {
  AdminError,
  type AdminErrorProps,
} from "@/components/admin/AdminError";

export default function AdminWorkspacesError(props: AdminErrorProps) {
  return <AdminError {...props} section="Workspaces" />;
}
