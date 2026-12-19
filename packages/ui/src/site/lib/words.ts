import { formatCount } from "../map/count.ts";

// Words are data, in the shape of the app's catalog: a string, a string with
// {slots}, or a pair for a count, with # for the number. A component names the
// part of the catalog it needs, so a missing word is a type error in the app.

export interface Plural {
  one: string;
  many: string;
}

export const plural = (n: number, words: Plural): string =>
  (n === 1 ? words.one : words.many).replace("#", formatCount(n));

export const fill = (template: string, slots: Record<string, string>): string =>
  template.replace(/\{(\w+)\}/g, (whole, name: string) => slots[name] ?? whole);

const lists = new Intl.ListFormat("en-IN", {
  style: "long",
  type: "conjunction",
});
export const listed = (items: readonly string[]): string => lists.format(items);
