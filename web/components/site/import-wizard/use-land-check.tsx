import { useEffect, useState } from "react";
import type { AlertWords } from "@solarlayout/ui/site/import-wizard";
import { WithEmail } from "@/components/with-email";
import type { TickedPlots } from "@/domain/site";
import { messages } from "@/lib/messages";
import { newestOnly } from "@/lib/newest-only";
import { checkLand } from "../actions";

const { title } = messages.site.review.tooMuchLand;

/**
 * What the API says of the land that is ticked and not chosen yet: a warning
 * while it is too much. The last answer stays until the next one, so nothing
 * jumps from tick to tick. Without an answer there is no warning, as choosing
 * the plots checks the same. Undefined asks nothing.
 */
export function useLandCheck(
  { id, version }: { id: string; version: number },
  ticked: TickedPlots | undefined,
): AlertWords | undefined {
  const [said, setSaid] = useState<string>();
  const [checks] = useState(() =>
    newestOnly(
      (it: { importId: string; ticked: TickedPlots }) => checkLand(it),
      (_, answer) => setSaid(answer),
    ),
  );
  const question = ticked && JSON.stringify(ticked);
  useEffect(() => {
    if (question === undefined) return;
    checks.ask({ importId: id, ticked: JSON.parse(question) as TickedPlots });
    return () => checks.drop();
    // Another version of the draft can give the same ticks other land.
  }, [checks, id, version, question]);
  return ticked && said
    ? { title, body: <WithEmail>{said}</WithEmail> }
    : undefined;
}
