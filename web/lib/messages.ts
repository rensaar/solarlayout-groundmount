import en from "@/messages/en.json" with { type: "json" };

/**
 * The product's words, from 1 catalog per language (messages/en.json). Every
 * string a person reads comes from here, never from a literal in a component,
 * so the voice linter can check them all (web/CLAUDE.md).
 */
export const messages = en;

/** A page's browser title: the page, then the product. 1 format for every page. */
export function pageTitle(page: string): string {
  return `${page} · ${messages.app.name}`;
}
