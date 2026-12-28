"use client";

import {
  AdminError,
  type AdminErrorProps,
} from "@/components/admin/AdminError";

export default function AdminUsersError(props: AdminErrorProps) {
  return <AdminError {...props} section="Users" />;
}
