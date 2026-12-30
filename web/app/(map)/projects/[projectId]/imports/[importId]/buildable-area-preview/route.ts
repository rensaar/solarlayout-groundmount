import { NextResponse } from "next/server";
import { getDraftPreview } from "@/server/site";

/**
 * A draft's buildable area. It is a request and not a Server Action, because
 * it can take seconds and the browser sends actions one after another
 * (use-buildable.ts). The API decides who may read it.
 */
export async function GET(
  _: Request,
  { params }: { params: Promise<{ importId: string }> },
) {
  const { importId } = await params;
  const preview = await getDraftPreview(importId);
  if (preview === null) return new NextResponse(null, { status: 404 });
  return NextResponse.json(preview, {
    headers: { "cache-control": "no-store" },
  });
}
