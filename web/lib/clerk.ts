import type { Appearance } from "@clerk/ui";
import { messages } from "@/lib/messages";

/**
 * Clerk's sign-in, sign-up and account components in the Rensaar design
 * system, through Clerk's own theming options only (ADR 027). Every value is
 * a theme variable of @rensaar/ui/theme.css, so the components follow the
 * light and dark themes without a second set. Square corners, the body and
 * heading faces, the accent for the one primary action, control edges that
 * hold 3:1, and a transparent card on a hairline, never a shadow.
 */
export const clerkAppearance: Appearance = {
  // Clerk's styles sit in their own layer, under Tailwind's utilities
  // (app/globals.css declares the order).
  cssLayerName: "clerk",
  options: {
    // Rensaar moves little: no fades or slides. This also keeps axe from
    // reading text halfway through a fade-in.
    animations: false,
    // The page's top bar carries the brand. With no logo in the dashboard,
    // Clerk still draws a fallback logo link in the form: leave it out.
    logoPlacement: "none",
  },
  variables: {
    colorPrimary: "var(--color-accent)",
    colorPrimaryForeground: "var(--color-bg)",
    colorBackground: "var(--color-bg)",
    colorForeground: "var(--color-ink)",
    colorMutedForeground: "var(--color-muted)",
    colorMuted: "var(--color-surface)",
    colorInput: "var(--color-surface)",
    colorInputForeground: "var(--color-ink)",
    colorBorder: "var(--color-control)",
    colorNeutral: "var(--color-ink)",
    colorRing: "var(--color-accent)",
    colorDanger: "var(--color-error)",
    colorSuccess: "var(--color-success)",
    colorWarning: "var(--color-warning)",
    colorModalBackdrop: "var(--color-scrim)",
    fontFamily: "var(--font-body)",
    fontFamilyButtons: "var(--font-heading)",
    fontFamilyMono: "var(--font-mono)",
    fontSize: "var(--text-input-text)",
    borderRadius: "0",
  },
  elements: {
    cardBox: "shadow-none border border-divider",
    card: "shadow-none",
    // The primary button is the one solid object: a flat fill, no shading.
    formButtonPrimary: "shadow-none bg-none",
    // The footer sits on the ground behind a hairline: surface is for inputs only.
    footer: "bg-transparent border-t border-divider",
  },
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
