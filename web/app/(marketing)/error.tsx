"use client";

import { useEffect } from "react";
import { SystemPage } from "@rensaar/ui";
import { errorMessage, type LoadError } from "@/components/page-error";

// An error on a public page. The site bar and footer stay, so the person can
// try again or go elsewhere.
export default function PublicError(props: LoadError) {
  const { error } = props;
  useEffect(() => {
    // Reported to the error tracker once observability is chosen (phase 9).
    console.error(error);
  }, [error]);
  return <SystemPage {...errorMessage(props)} className="min-h-0 flex-1" />;
}
