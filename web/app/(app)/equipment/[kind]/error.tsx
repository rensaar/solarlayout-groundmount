"use client";

import { PageError } from "@/components/page-error";
import { messages } from "@/lib/messages";

export default function EquipmentError(props: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <PageError title={messages.equipment.catalogs.label} {...props} />;
}
