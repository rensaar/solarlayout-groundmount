import { readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { parse } from "yaml";

// The backend as the contracts describe it, for end-to-end tests of the web
// app alone. Each GET answers with the example, or the first named example,
// of its 200 response in contracts/*.yaml, so a page is tested against the
// contract, never against data invented here. A path with a parameter, such as
// /v1/projects/{projectId}, answers its example for any value. Where the
// parameter's own example has the name of a response's example, that value gets
// that response. Anything else is a 404 problem. Run by Playwright (playwright.config.ts) with node's type
// stripping.

type Content = {
  example?: unknown;
  examples?: Record<string, { value: unknown }>;
};
type Operation = {
  responses?: Record<string, { content?: Record<string, Content> }>;
};
type Parameter = { examples?: Record<string, { value: string }> };
type Example = { type: string; body: unknown };

// The response's example, the named one, or its first named one, of whatever
// media type (a draft's map is GeoJSON).
function exampleOf(operation?: Operation, name?: string): Example | undefined {
  const [type, content] =
    Object.entries(operation?.responses?.["200"]?.content ?? {})[0] ?? [];
  if (type === undefined || content === undefined) return undefined;
  const named = content.examples ?? {};
  const body =
    content.example ??
    (name === undefined ? Object.values(named)[0] : named[name])?.value;
  return body === undefined ? undefined : { type, body };
}
type Contract = {
  paths?: Record<string, { get?: Operation; parameters?: Parameter[] }>;
};

const CONTRACTS = join(import.meta.dirname, "..", "..", "contracts");
const port = Number(process.env.MOCK_API_PORT ?? "3299");

const examples = new Map<RegExp, Example>();
const pattern = (path: string) =>
  new RegExp(`^${path.replace(/\{[^}]+\}/g, "[^/]+")}$`);
for (const file of readdirSync(CONTRACTS).filter((f) => f.endsWith(".yaml"))) {
  const contract = parse(
    readFileSync(join(CONTRACTS, file), "utf8"),
  ) as Contract;
  for (const [path, item] of Object.entries(contract.paths ?? {})) {
    for (const { examples: values = {} } of item.parameters ?? [])
      for (const [name, { value }] of Object.entries(values)) {
        const example = exampleOf(item.get, name);
        if (example !== undefined)
          examples.set(pattern(path.replace(/\{[^}]+\}/, value)), example);
      }
    const example = exampleOf(item.get);
    if (example !== undefined) examples.set(pattern(path), example);
  }
}

createServer((request, response) => {
  const path = new URL(request.url ?? "/", "http://localhost").pathname;
  const example =
    request.method === "GET"
      ? [...examples].find(([route]) => route.test(path))?.[1]
      : undefined;
  if (example === undefined) {
    response.writeHead(404, { "content-type": "application/problem+json" });
    response.end(
      JSON.stringify({
        type: "urn:solarlayout:problem:not-found",
        title: "Not found",
        status: 404,
        detail: path,
      }),
    );
    return;
  }
  response.writeHead(200, { "content-type": example.type });
  response.end(JSON.stringify(example.body));
}).listen(port, () => {
  console.log(
    `Mock API on port ${String(port)}: ${[...examples.keys()].map((r) => r.source).join(", ")}`,
  );
});
