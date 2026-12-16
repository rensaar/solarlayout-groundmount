import { ThemeSwitch } from "@rensaar/ui";
import { messages } from "@/lib/messages";

/** The theme switch of every page outside the signed-in app. */
export function FooterThemeSwitch() {
  return (
    <ThemeSwitch
      label={messages.theme.label}
      labels={{
        system: messages.theme.system,
        light: messages.theme.light,
        dark: messages.theme.dark,
      }}
    />
  );
}
