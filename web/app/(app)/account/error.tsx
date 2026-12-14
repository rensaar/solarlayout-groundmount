"use client";

import { PageError } from "@/components/page-error";
import { messages } from "@/lib/messages";

export default function AccountError(props: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <PageError title={messages.account.title} {...props} />;
}
