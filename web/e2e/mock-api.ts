import { readdirSync, readFileSync } from "node:fs";
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { join } from "node:path";
import { parse } from "yaml";

// The backend as the contracts describe it, for end-to-end tests of the web
// app alone. Each GET answers with the example, or the first named example,
// of its 200 response in contracts/*.yaml, so a page is tested against the
// contract, never against data invented here. A path with a parameter, such as
// /v1/projects/{projectId}, answers its example for any value. Where the
// parameter's own example has the name of a response's example, that value gets
// that response. A project can also be replaced (PUT), so that a test can save
// twice: see `replace`. Anything else is a 404 problem. Run by Playwright
// (playwright.config.ts) with node's type stripping.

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

// The projects that a test replaced, by path. A test that saves uses an ID of
// its own, so no other test sees its changes.
const replaced = new Map<string, Example>();

type Versioned = { version: number };

/**
 * What the contract says of PUT /v1/projects/{projectId}: the body replaces
 * each field, a field left out is cleared, and If-Match must name the
 * project's version. undefined when it names another one.
 */
function replace(
  path: string,
  now: Example,
  ifMatch: string | undefined,
  input: object,
): Example | undefined {
  const { version } = now.body as Versioned;
  if (ifMatch !== `"${String(version)}"`) return undefined;
  const { id, createdAt, updatedAt } = now.body as Record<string, unknown>;
  const body = { id, createdAt, updatedAt, ...input, version: version + 1 };
  const next = { type: now.type, body };
  replaced.set(path, next);
  return next;
}

// The example of a project, under the ID that the path names.
function projectAt(path: string, example?: Example): Example | undefined {
  const id = /^\/v1\/projects\/([^/]+)$/.exec(path)?.[1];
  if (id === undefined || example === undefined) return example;
  return (
    replaced.get(path) ?? {
      ...example,
      body: { ...(example.body as object), id },
    }
  );
}

createServer((request, response) => {
  void answer(request, response);
}).listen(port, () => {
  console.log(
    `Mock API on port ${String(port)}: ${[...examples.keys()].map((r) => r.source).join(", ")}`,
  );
});

async function answer(request: IncomingMessage, response: ServerResponse) {
  const path = new URL(request.url ?? "/", "http://localhost").pathname;
  const found = projectAt(
    path,
    [...examples].find(([route]) => route.test(path))?.[1],
  );
  const problem = (status: number, title: string) => {
    response.writeHead(status, { "content-type": "application/problem+json" });
    response.end(
      JSON.stringify({
        type: `urn:solarlayout:problem:${title.toLowerCase().replaceAll(" ", "-")}`,
        title,
        status,
        detail: path,
      }),
    );
  };
  let example = request.method === "GET" ? found : undefined;
  if (
    request.method === "PUT" &&
    found !== undefined &&
    /^\/v1\/projects\/[^/]+$/.test(path)
  ) {
    let sent = "";
    for await (const chunk of request) sent += String(chunk);
    example = replace(
      path,
      found,
      request.headers["if-match"],
      JSON.parse(sent) as object,
    );
    if (example === undefined) return problem(412, "Precondition failed");
  }
  if (example === undefined) return problem(404, "Not found");
  response.writeHead(200, { "content-type": example.type });
  response.end(JSON.stringify(example.body));
}
