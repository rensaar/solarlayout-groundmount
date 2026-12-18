"use client";

import { SystemPage } from "@rensaar/ui";
import { errorMessage, type LoadError } from "@/components/page-error";

// A map page has no App shell, so its error takes the whole window.
export default function ReviewError(props: LoadError) {
  return <SystemPage {...errorMessage(props)} className="min-h-full" />;
}
