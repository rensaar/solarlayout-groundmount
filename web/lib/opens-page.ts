import { unstable_rethrow } from "next/navigation";

/**
 * Waits for an action that may open another page. Next.js opens the page from
 * the action's answer, then rejects the action with a redirect. Left alone in
 * the window, that redirect opens the same page again, and the backend reads
 * all of it twice. So it ends here; any other error goes on.
 */
export async function opensPage(action: Promise<unknown>): Promise<void> {
  try {
    await action;
  } catch (error) {
    try {
      unstable_rethrow(error);
    } catch {
      return;
    }
    throw error;
  }
}
