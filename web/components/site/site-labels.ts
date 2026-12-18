import { SITE_WORDS, type SiteLabels } from "@rensaar/ui/map";
import { fill } from "@/application/projects/view";
import { messages } from "@/lib/messages";

// The site components' words, from the catalog. A SiteWords key "a.b.c" is
// the catalog's site.a.b.c. A word is a string; a sentence with figures has
// {slots}; a count is { one, many }, with # for the number. A few sentences
// join a list or count more than 1 thing: they are built below. A key that
// is also the start of other keys keeps its own word in "text".

type Plural = { one: string; many: string };
type Entry = string | Plural | Record<string, string | Plural>;

const counts = new Intl.NumberFormat("en-IN");
const lists = new Intl.ListFormat("en-IN", {
  style: "long",
  type: "conjunction",
});

export function plural(n: number, { one, many }: Plural): string {
  return (n === 1 ? one : many).replace("#", counts.format(n));
}

function entry(key: string): Entry {
  let node: unknown = messages.site;
  for (const part of key.split(".")) {
    node = (node as Record<string, unknown> | undefined)?.[part];
  }
  if (node === undefined) throw new Error(`The catalog has no site.${key}.`);
  return node as Entry;
}

function filled(template: string) {
  return (slots: Record<string, unknown>) =>
    fill(
      template,
      Object.fromEntries(
        Object.entries(slots).map(([name, value]) => [
          name,
          typeof value === "number" ? counts.format(value) : String(value),
        ]),
      ),
    );
}

function word(key: string): unknown {
  const at = entry(key);
  const found =
    typeof at === "object" && "text" in at && typeof at.text === "string"
      ? at.text
      : at;
  if (typeof found === "string")
    return found.includes("{") ? filled(found) : found;
  return ({ n }: { n: number }) => plural(n, found as Plural);
}

const blocked = entry("confirm.blocked.body") as {
  text: string;
  unmarked: Plural;
};
const lineParts = entry("details.lineParts") as Plural;
const cleared = entry("details.typeCleared") as {
  text: string;
  apply: Plural;
  were: Plural;
};
const mapLabel = entry("map.label") as Plural & { selected: string };
const head = entry("details.head") as { separator: string };
const marked = entry("announce.marked") as Plural & { left: string };

const built: SiteLabels = {
  "confirm.blocked.body": ({ list, unmarked }) =>
    fill(blocked.text, {
      list: lists.format(list),
      unmarked: plural(unmarked, blocked.unmarked),
    }),
  "details.lineParts": ({ parts, length }) =>
    fill(plural(parts, lineParts), { length }),
  "details.typeCleared": ({ from, cleared: names, count }) =>
    fill(cleared.text, {
      from,
      cleared: lists.format(names),
      apply: plural(count, cleared.apply),
      were: plural(count, cleared.were),
    }),
  "details.head": ({ folder, kind, size }) =>
    [folder, kind, size].filter(Boolean).join(head.separator),
  "map.label": ({ n, selected }) => {
    const label = plural(n, mapLabel);
    return selected === undefined
      ? label
      : fill(mapLabel.selected, { label, selected: counts.format(selected) });
  },
  "announce.marked": ({ n, name, use, left }) =>
    `${fill(plural(n, marked), { name, use })} ${plural(left, {
      one: marked.left,
      many: marked.left,
    })}`,
};

let labels: SiteLabels | undefined;

/** Every word of the site components, from the catalog. */
export function siteLabels(): SiteLabels {
  labels ??= Object.fromEntries(
    Object.keys(SITE_WORDS).map((key) => [
      key,
      key in built ? built[key as keyof SiteLabels] : word(key),
    ]),
  ) as SiteLabels;
  return labels;
}
