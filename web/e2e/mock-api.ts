import { readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { parse } from "yaml";

// The backend as the contracts describe it, for end-to-end tests of the web
// app alone. Each GET answers with the example of its 200 response in
// contracts/*.yaml, so a page is tested against the contract, never against
// data invented here. Anything else is a 404 problem. Run by Playwright
// (playwright.config.ts) with node's type stripping.

type Operation = {
  responses?: Record<
    string,
    { content?: Record<string, { example?: unknown }> }
  >;
};
type Contract = { paths?: Record<string, { get?: Operation }> };

const CONTRACTS = join(import.meta.dirname, "..", "..", "contracts");
const port = Number(process.env.MOCK_API_PORT ?? "3299");

const examples = new Map<string, unknown>();
for (const file of readdirSync(CONTRACTS).filter((f) => f.endsWith(".yaml"))) {
  const contract = parse(
    readFileSync(join(CONTRACTS, file), "utf8"),
  ) as Contract;
  for (const [path, item] of Object.entries(contract.paths ?? {})) {
    const example =
      item.get?.responses?.["200"]?.content?.["application/json"]?.example;
    if (example !== undefined) examples.set(path, example);
  }
}

createServer((request, response) => {
  const path = new URL(request.url ?? "/", "http://localhost").pathname;
  const example = request.method === "GET" ? examples.get(path) : undefined;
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
  response.writeHead(200, { "content-type": "application/json" });
  response.end(JSON.stringify(example));
}).listen(port, () => {
  console.log(
    `Mock API on port ${String(port)}: ${[...examples.keys()].join(", ")}`,
  );
});
