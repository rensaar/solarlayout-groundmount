import type { Appearance } from "@clerk/ui";
import { clerkAppearance as look } from "@rensaar/ui/clerk";
import { messages } from "@/lib/messages";

/**
 * Clerk's sign-in, sign-up and account components in the library's look
 * (ADR 035): nothing about Clerk is styled here. Passing the library's object
 * as Clerk's own type makes a renamed Clerk key fail the build.
 */
export const clerkAppearance: Appearance = {
  ...look,
  // No fades between Clerk's steps, so axe never reads text halfway through one.
  options: { ...look.options, animations: false },
};

/**
 * Clerk's own words where they break Voice V1 (exclamation marks, "Please"),
 * replaced from the catalog. Clerk's other strings are its English defaults.
 */
export const clerkLocalization = {
  signIn: {
    start: {
      title: messages.signIn.title,
      subtitle: messages.signIn.subtitle,
    },
  },
  signUp: {
    start: {
      title: messages.signUp.title,
      subtitle: messages.signUp.subtitle,
    },
  },
};
