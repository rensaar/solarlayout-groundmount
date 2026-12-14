"use client";

import { PageError } from "@/components/page-error";
import { messages } from "@/lib/messages";

export default function AdminItemError(props: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <PageError title={messages.admin.catalogs} {...props} />;
}
