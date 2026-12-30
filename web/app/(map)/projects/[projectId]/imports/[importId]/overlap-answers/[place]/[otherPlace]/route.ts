import { NextResponse } from "next/server";
import { overlapAnswersSchema } from "@/lib/validation/site";
import { getOverlapAnswers } from "@/server/site";

/**
 * What each answer for 2 plots that overlap gives. It is a request and not a
 * Server Action, so that it does not wait for a change on its way
 * (use-overlap-answers.ts). The API decides who may read it.
 */
export async function GET(
  _: Request,
  {
    params,
  }: {
    params: Promise<{ importId: string; place: string; otherPlace: string }>;
  },
) {
  const asked = overlapAnswersSchema.safeParse(await params);
  const answers = asked.success
    ? await getOverlapAnswers(asked.data.importId, [
        asked.data.place,
        asked.data.otherPlace,
      ])
    : null;
  if (answers === null) return new NextResponse(null, { status: 404 });
  return NextResponse.json(answers, {
    headers: { "cache-control": "no-store" },
  });
}
