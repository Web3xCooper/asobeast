"use client";

import {
  AdminError,
  type AdminErrorProps,
} from "@/components/admin/AdminError";

export default function AdminCapacityError(props: AdminErrorProps) {
  return <AdminError {...props} section="Capacity" />;
}
