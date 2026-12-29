import { createSign, generateKeyPairSync, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { createServer, type IncomingMessage } from "node:http";
import { join } from "node:path";
import { parse } from "yaml";

// The backend as the contracts describe it, for the browser tests. Each GET and
// POST answers with the example, or the first named example, of its 200
// response in contracts/*.yaml, so a page is tested against the contract,
// never against data invented here. A path with a parameter answers its example
// for any value; where the parameter's own example has the name of a
// response's example, that value gets that response. Anything else is a 404
// problem. It remembers nothing. It also signs the session tokens of the run.
// Run by Playwright (playwright.config.ts) with node's type stripping.

type Named = Record<string, { value: unknown }>;
type Operation = {
  responses?: Record<
    string,
    { content?: Record<string, { example?: unknown; examples?: Named }> }
  >;
};
type Contract = {
  paths?: Record<
    string,
    { get?: Operation; post?: Operation; parameters?: { examples?: Named }[] }
  >;
};
type Answer = { type: string; body: unknown };

/** The response's example, the named one, or its first named one, of whatever media type (a draft's map is GeoJSON). */
function exampleOf(operation?: Operation, name?: string): Answer | undefined {
  const [type, content] =
    Object.entries(operation?.responses?.["200"]?.content ?? {})[0] ?? [];
  if (type === undefined || content === undefined) return undefined;
  const named = content.examples ?? {};
  const body =
    content.example ??
    (name === undefined ? Object.values(named)[0] : named[name])?.value;
  return body === undefined ? undefined : { type, body };
}

const CONTRACTS = join(import.meta.dirname, "..", "..", "contracts");
const answers: { asked: RegExp; answer: Answer }[] = [];
for (const file of readdirSync(CONTRACTS).filter((f) => f.endsWith(".yaml"))) {
  const { paths = {} } = parse(
    readFileSync(join(CONTRACTS, file), "utf8"),
  ) as Contract;
  for (const [path, item] of Object.entries(paths))
    for (const method of ["get", "post"] as const) {
      const add = (at: string, answer?: Answer) => {
        const any = at.replace(/\{[^}]+\}/g, "[^/]+");
        const asked = new RegExp(`^${method.toUpperCase()} ${any}$`);
        if (answer) answers.push({ asked, answer });
      };
      for (const { examples = {} } of item.parameters ?? [])
        for (const [name, { value }] of Object.entries(examples))
          add(
            path.replace(/\{[^}]+\}/, String(value)),
            exampleOf(item[method], name),
          );
      add(path, exampleOf(item[method]));
    }
}

// Clerk's part (ADR 051). The key pair that signs this run's session tokens is
// made here and never leaves the process: Clerk's server code in the web app
// asks for the public key, and a test asks for a signed token.
const sessionKey = generateKeyPairSync("rsa", { modulusLength: 2048 });
const kid = `ins_${randomUUID()}`;
const publicKey = sessionKey.publicKey.export({ format: "jwk" });
const jwks = { keys: [{ ...publicKey, kid, alg: "RS256", use: "sig" }] };

/** A session token with these claims. Its category is the one Clerk gives a session token. */
function signed(claims: string): string {
  const header = { alg: "RS256", kid, typ: "JWT", cat: "cl_B7d4PD111AAA" };
  const content = [JSON.stringify(header), claims]
    .map((part) => Buffer.from(part).toString("base64url"))
    .join(".");
  const signature = createSign("RSA-SHA256")
    .update(content)
    .sign(sessionKey.privateKey, "base64url");
  return `${content}.${signature}`;
}

async function sentWith(request: IncomingMessage): Promise<string> {
  let sent = "";
  for await (const chunk of request) sent += String(chunk);
  return sent;
}

createServer((request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://localhost");
  const send = (status: number, type: string, body: unknown) =>
    response
      .writeHead(status, { "content-type": type })
      .end(JSON.stringify(body));
  if (pathname === "/v1/jwks") return send(200, "application/json", jwks);
  if (pathname === "/stand-in/session-token")
    return void sentWith(request).then((claims) =>
      response.end(signed(claims)),
    );
  const asked = `${request.method ?? "GET"} ${pathname}`;
  const found = answers.find((it) => it.asked.test(asked))?.answer;
  if (found) return send(200, found.type, found.body);
  return send(404, "application/problem+json", {
    type: "urn:solarlayout:problem:not-found",
    title: "Not found",
    status: 404,
    detail: asked,
  });
}).listen(Number(process.env.MOCK_API_PORT));
