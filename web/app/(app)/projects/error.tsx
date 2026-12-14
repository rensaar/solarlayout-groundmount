"use client";

import { PageError } from "@/components/page-error";
import { messages } from "@/lib/messages";

export default function ProjectsError(props: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <PageError title={messages.projects.title} {...props} />;
}
