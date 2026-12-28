"use client";

import {
  AdminError,
  type AdminErrorProps,
} from "@/components/admin/AdminError";

export default function AdminConversionError(props: AdminErrorProps) {
  return <AdminError {...props} section="Conversion" />;
}
