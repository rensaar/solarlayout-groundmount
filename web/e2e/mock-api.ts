import { createSign, generateKeyPairSync, randomUUID } from "node:crypto";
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
// that response. A project can also be changed, so that a test can save twice or
// archive it: see `change`. Its site can be removed, and its draft discarded:
// see `end`. A file can be sent and its draft opened: see `draftAt`. A site can be edited: see `edit`. An import can wait at its last step for obstacles' types: see `untyped`. The person with no name is told by their token: see `me`. An import's undo is refused. Anything else is a 404 problem. It
// also signs the session tokens of the run: see `signed`. Run by
// Playwright (playwright.config.ts) with node's type stripping.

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
  paths?: Record<
    string,
    { get?: Operation; post?: Operation; parameters?: Parameter[] }
  >;
  components?: { examples?: Record<string, { value: unknown }> };
};

const CONTRACTS = join(import.meta.dirname, "..", "..", "contracts");
const port = Number(process.env.MOCK_API_PORT ?? "3299");

const examples = new Map<RegExp, Example>();
/** The contract's example for this path. */
const contractExample = (path: string) =>
  [...examples].find(([route]) => route.test(path))?.[1].body;
/** The contract's import that is ready to confirm. */
let readyExample: unknown;
/** The contract's draft that started from a revision. */
let editExample: unknown;
/** The contract's address for a land file. */
let uploadExample: unknown;
const pattern = (path: string) =>
  new RegExp(`^${path.replace(/\{[^}]+\}/g, "[^/]+")}$`);
for (const file of readdirSync(CONTRACTS).filter((f) => f.endsWith(".yaml"))) {
  const contract = parse(
    readFileSync(join(CONTRACTS, file), "utf8"),
  ) as Contract;
  readyExample ??= exampleOf(
    contract.paths?.["/v1/site-imports/{importId}"]?.get,
    "ready",
  )?.body;
  editExample ??= contract.components?.examples?.ChangedSite?.value;
  uploadExample ??= Object.values(
    contract.paths?.["/v1/sites/uploads"]?.post?.responses?.["201"]?.content ??
      {},
  )[0]?.example;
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

// The projects that a test changed, by path; null for a deleted one. A test
// that changes a project uses an ID of its own, so no other test sees it.
const changed = new Map<string, Example | null>();

type Project = { state: string; version: number; [field: string]: unknown };

const CHANGE = /^(\/v1\/projects\/[^/]+)(?:\/(contract|archive|restore))?$/;

/**
 * What the contract says of a project's changes: each needs its state, then
 * its version in If-Match. A section's body replaces that section's fields.
 * Answers the changed project, null once it is deleted, or why it did not.
 */
function change(
  method: string,
  path: string,
  part: string | undefined,
  now: Example,
  ifMatch: string | undefined,
  input: object,
): Example | null | "Project archived" | "Project not archived" | "Stale" {
  const project = now.body as Project;
  const needs =
    method === "DELETE" || part === "restore" ? "archived" : "active";
  if (project.state !== needs)
    return needs === "active" ? "Project archived" : "Project not archived";
  if (ifMatch !== `"${String(project.version)}"`) return "Stale";
  const { id, contract, state, archivedAt, createdAt, updatedAt } = project;
  const body = {
    ...(method === "PUT" && part === undefined
      ? { id, contract, state, createdAt, updatedAt, ...input }
      : { ...project, archivedAt }),
    ...(part === "contract" && {
      contract: Object.keys(input).length > 0 ? input : undefined,
    }),
    ...(part === "archive" && {
      state: "archived",
      archivedAt: "2026-12-18T10:00:00Z",
    }),
    ...(part === "restore" && { state: "active", archivedAt: undefined }),
    version: project.version + 1,
  };
  const next = method === "DELETE" ? null : { type: now.type, body };
  changed.set(path, next);
  return next;
}

// The sites and drafts that a test ended, by project. A project's site and
// draft carry the project's ID with their own prefix, so 1 test's removal
// leaves the others' sites.
const ended = new Set<string>();

const END =
  /^\/v1\/(?:sites\/(site)|site-imports\/(simp))_([^/]+?)(\/discard)?$/;

/**
 * Removes a site, or discards a draft. A site's open draft goes with it, and
 * the request has to name it (ADR 049).
 */
function end(path: string, named: string | null): number | undefined {
  const [, site, , id] = END.exec(path) ?? [];
  if (id === undefined) return undefined;
  const draft = `simp_${id}`;
  if (site !== undefined && !ended.has(draft) && named !== draft) return 409;
  ended.add(draft);
  if (site !== undefined) ended.add(`site_${id}`);
  return 204;
}

/** What a test changed in a draft: the places of the obstacles that it removed, and what it added, with the type of each. */
interface Edit {
  removed: Set<number>;
  added: { place: number; type: string; geometry?: object }[];
}

/** The drafts that a test opened from a site's current revision, by ID. */
const edits = new Map<string, Edit>();

/** The drafts among them that were saved, which refuse every later change. */
const saved = new Set<string>();

type Shape = { place: number; mark: string; [field: string]: unknown };

/**
 * The facts of a draft from a revision. Its shapes are those of the contract's
 * import, without the problems that a saved site cannot have, and its obstacle
 * is the one of the contract's revision. Its version stays the same.
 */
function editFacts({ removed, added }: Edit) {
  const facts = contractExample("/v1/site-imports/simp_x/facts") as {
    version: number;
    shapes: Shape[];
  };
  const revision = contractExample("/v1/sites/site_x/revisions/1") as {
    obstacles: { id: string }[];
  };
  const match = { id: revision.obstacles[0]?.id };
  // The contract's own added tree, once for each that was added. A line has its own facts.
  const { changed } = editExample as {
    changed: { shapes: [Shape]; madeGeometry: [object] };
  };
  const drawn = added.map(({ place, type }, i) => ({
    ...changed.shapes[0],
    place,
    ...(removed.has(place) && { mark: "left-out" }),
    name: `Tree ${String(i + 1)}`,
    ...(type === "transmission-line" && {
      name: "Line 1",
      obstacle: { type, lineCurrent: "ac" },
      factsTaken: [{ type, facts: ["line-voltage", "line-current"] }],
    }),
    ...(type === "water-body" && {
      name: "Pond 1",
      obstacle: { type },
      factsTaken: [{ type, facts: [] }],
    }),
  }));
  return {
    ...facts,
    shapes: [
      ...facts.shapes.map((shape) => ({
        ...shape,
        ...(shape.mark === "obstacle" && { match }),
        mark: removed.has(shape.place) ? "left-out" : shape.mark,
        blockers: [],
        defects: [],
      })),
      ...drawn,
    ],
    madeGeometry: added.map(({ place, geometry }) => ({
      ...changed.madeGeometry[0],
      place,
      ...(geometry && { drawn: geometry }),
    })),
  };
}

/** The contract's draft from a revision, as this one's changes leave it, and what a change to the shape at [changed] made different. */
function editOf(draft: string, edit: Edit, changed?: number) {
  const { version, shapes, madeGeometry } = editFacts(edit);
  const { removed, added } = edit;
  return {
    ...(editExample as object),
    version,
    changed:
      changed === undefined
        ? undefined
        : {
            fromVersion: version,
            shapes: shapes.filter(({ place }) => place === changed),
            madeGeometry: madeGeometry.filter(({ place }) => place === changed),
            takenAway: [],
          },
    id: draft,
    projectId: draft.replace("simp_", "prj_"),
    startedFrom: 1,
    canUndo: removed.size + added.length > 0,
    changes: {
      added: added.length,
      removed: removed.size,
      corrected: 0,
      unchanged: 1,
    },
  };
}

/**
 * What the contract says of a drawn shape, by how many corners it has: too
 * few, or none wrong. An area with 5 stands for one that crosses itself.
 */
function shapeCheck({ geometry }: { geometry: Drawn }) {
  if (geometry.type === "LineString")
    return geometry.coordinates.length < 2 ? { problem: "too-few-points" } : {};
  const corners = (geometry.coordinates[0]?.length ?? 0) - 1;
  if (corners < 3) return { problem: "too-few-corners" };
  return corners === 5 ? { problem: "crosses-itself" } : {};
}

type Drawn =
  | { type: "LineString"; coordinates: number[][] }
  | { type: "Polygon"; coordinates: number[][][] };

/** The first place that no shape of the contract's draft has. */
const FIRST_ADDED = 1_001;

/** Edit site: the draft, its facts, an added obstacle with its later shapes, and an obstacle's removal, its undo and its return. */
function edit(
  method: string,
  path: string,
  { type, geometry }: { type?: string; geometry?: object } = {},
): unknown {
  const [draft = "", ...rest] = path
    .replace("/v1/site-imports/", "")
    .split("/");
  const now = edits.get(draft);
  if (now === undefined) return undefined;
  const asked = `${method} ${rest.at(-1) ?? ""}`;
  const place = Number(rest[1]);
  switch (asked) {
    case "GET ":
      return editOf(draft, now);
    case "GET facts":
      return editFacts(now);
    case "POST obstacles": {
      const next = FIRST_ADDED + now.added.length;
      now.added.push({ place: next, type: type ?? "tree", geometry });
      return { import: editOf(draft, now, next), place: next };
    }
    case "POST redraw":
      now.added = now.added.map((it) =>
        it.place === place ? { ...it, geometry } : it,
      );
      return editOf(draft, now, place);
    case "POST remove":
      now.removed.add(place);
      return editOf(draft, now, place);
    case "POST bring-back":
      now.removed.delete(place);
      return editOf(draft, now, place);
    // Only a removal can be undone here.
    case "POST undo": {
      const last = [...now.removed].at(-1);
      if (last === undefined) return undefined;
      now.removed.delete(last);
      return editOf(draft, now, last);
    }
    case "POST confirm": {
      edits.delete(draft);
      ended.add(draft);
      saved.add(draft);
      const site = contractExample("/v1/projects/prj_x/site") as {
        currentRevision: object;
      };
      return {
        ...site,
        currentRevision: { ...site.currentRevision, number: 2 },
      };
    }
    default:
      return undefined;
  }
}

/**
 * The imports at their last step whose obstacles had no type, by ID, with the
 * type that each place was given since.
 */
const untyped = new Map<string, Map<number, string>>();

/** A first import that lacks the types of its obstacles: its summary, its facts, its changes, and what giving a type leaves. */
function untypedDraft(
  method: string,
  path: string,
  { obstacle }: { obstacle?: { type?: string } } = {},
): unknown {
  const [draft = "", ...rest] = path
    .replace("/v1/site-imports/", "")
    .split("/");
  const given = untyped.get(draft);
  if (given === undefined) return undefined;
  const facts = contractExample("/v1/site-imports/simp_x/facts") as {
    shapes: Shape[];
  };
  const asked = `${method} ${rest.at(-1) ?? ""}`;
  if (asked === "POST describe" && obstacle?.type)
    given.set(Number(rest[1]), obstacle.type);
  else if (asked === "GET facts")
    return {
      ...facts,
      shapes: facts.shapes.map((shape) => {
        const type = given.get(shape.place);
        return {
          ...shape,
          mark: "obstacle",
          obstacle: type && { type },
          voltageToCheck: undefined,
          blockers: type ? [] : ["no-type"],
          notices: [],
          defects: [],
        };
      }),
    };
  else if (asked === "GET changes")
    return {
      items: facts.shapes.map(({ place, name }) => ({
        kind: "added",
        mark: "obstacle",
        name,
        place,
        corrected: [],
      })),
    };
  else if (asked !== "GET ") return undefined;
  const count = facts.shapes.length - given.size;
  const ready = readyExample as {
    progress: object;
    readiness: { notices: object[] };
  };
  return {
    ...ready,
    progress: { ...ready.progress, readyToConfirm: count === 0 },
    id: draft,
    projectId: draft.replace("simp_", "prj_"),
    linesToCheck: [],
    readiness: {
      ...ready.readiness,
      blockers: count > 0 ? [{ kind: "no-type", count }] : [],
    },
  };
}

/** The caller, by the session token's claims. One has no name, as when Clerk does not ask for it. */
function me(token: string | undefined, example?: Example) {
  const claims = JSON.parse(
    Buffer.from(token?.split(".")[1] ?? "", "base64url").toString() || "{}",
  ) as { sub?: string };
  if (example === undefined || claims.sub !== "user_no_name") return example;
  const { user, ...rest } = example.body as { user: object };
  return { ...example, body: { ...rest, user: { ...user, name: undefined } } };
}

/** The draft that a new import of a project opens. */
const draftStartedBy = (path: string) =>
  path.replace(/^\/v1\/projects\/prj_([^/]+)\/site-imports$/, "simp_$1");

/** A project's site or imports, under IDs of its own, as `end` left them. */
function landAt(path: string, example?: Example): Example | null | undefined {
  const [, id, part] =
    /^\/v1\/projects\/prj_([^/]+)\/(site|site-imports)$/.exec(path) ?? [];
  if (id === undefined || example === undefined) return example;
  if (part === "site")
    return ended.has(`site_${id}`)
      ? null
      : { ...example, body: { ...(example.body as object), id: `site_${id}` } };
  const { items } = example.body as { items: object[] };
  return {
    ...example,
    body: {
      items: ended.has(`simp_${id}`)
        ? []
        : items.map((item) => ({ ...item, id: `simp_${id}` })),
    },
  };
}

/** The contract's import, under the ID that the path names, in the project of that name, open until a test ends it. */
function draftAt(path: string, example?: Example): Example | undefined {
  const id = /^\/v1\/site-imports\/simp_([^/]+)$/.exec(path)?.[1];
  if (id === undefined || example === undefined) return example;
  return {
    ...example,
    body: {
      ...(example.body as object),
      id: `simp_${id}`,
      projectId: `prj_${id}`,
      ...(ended.has(`simp_${id}`) && {
        state: saved.has(`simp_${id}`) ? "confirmed" : "discarded",
      }),
    },
  };
}

/** The archived projects are the ones that the tests archived. */
const archivedPage = (): Example => ({
  type: "application/json",
  body: {
    items: [...changed.values()]
      .map((example) => example?.body as Project | undefined)
      .filter((project) => project?.state === "archived"),
  },
});

// The example of a project, under the ID that the path names.
function projectAt(path: string, example?: Example): Example | undefined {
  const id = /^\/v1\/projects\/([^/]+)$/.exec(path)?.[1];
  if (id === undefined || example === undefined) return example;
  const now = changed.get(path);
  if (now !== undefined) return now ?? undefined;
  return { ...example, body: { ...(example.body as object), id } };
}

// Clerk's part (ADR 051). The key pair that signs this run's session tokens is
// made here and never leaves the process: Clerk's server code in the web app
// asks for the public key, and a test asks for a signed token.
const sessionKey = generateKeyPairSync("rsa", { modulusLength: 2048 });
const kid = `ins_${randomUUID()}`;
const jwks = {
  keys: [
    {
      ...sessionKey.publicKey.export({ format: "jwk" }),
      kid,
      alg: "RS256",
      use: "sig",
    },
  ],
};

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
  void answer(request, response);
}).listen(port, () => {
  console.log(
    `Mock API on port ${String(port)}: ${[...examples.keys()].map((r) => r.source).join(", ")}`,
  );
});

async function answer(request: IncomingMessage, response: ServerResponse) {
  const url = new URL(request.url ?? "/", "http://localhost");
  const path = url.pathname;
  if (path === "/v1/jwks") {
    response.writeHead(200, { "content-type": "application/json" });
    return response.end(JSON.stringify(jwks));
  }
  if (path === "/stand-in/session-token")
    return response.end(signed(await sentWith(request)));
  const exampleAt = (at: string) =>
    projectAt(
      at,
      draftAt(at, [...examples].find(([route]) => route.test(at))?.[1]),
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
  const method = request.method ?? "GET";
  if (path.endsWith("/check-shape")) {
    const drawn = JSON.parse(await sentWith(request)) as { geometry: Drawn };
    response.writeHead(200, { "content-type": "application/json" });
    return response.end(JSON.stringify(shapeCheck(drawn)));
  }
  const needsType = /^\/stand-in\/needs-type\/(simp_.+)$/.exec(path)?.[1];
  if (needsType !== undefined) {
    untyped.set(needsType, new Map());
    return response.writeHead(204).end();
  }
  const drawn = /\/(obstacles|redraw|describe)$/.test(path)
    ? (JSON.parse((await sentWith(request)) || "{}") as {
        type?: string;
        geometry?: object;
        obstacle?: { type?: string };
      })
    : undefined;
  const edited = edit(method, path, drawn) ?? untypedDraft(method, path, drawn);
  if (edited !== undefined) {
    response.writeHead(200, { "content-type": "application/json" });
    return response.end(JSON.stringify(edited));
  }
  if (method === "POST" && saved.has(path.split("/")[3] ?? ""))
    return problem(409, "Site import closed");
  const [, project, part] = CHANGE.exec(path) ?? [];
  const now = project === undefined ? undefined : exampleAt(project);
  let example: Example | undefined;
  if (method === "GET")
    example =
      path === "/v1/projects" && url.searchParams.get("state") === "archived"
        ? archivedPage()
        : path === "/v1/me"
          ? me(request.headers.authorization, exampleAt(path))
          : (landAt(path, exampleAt(path)) ?? undefined);
  else if (project !== undefined && now !== undefined) {
    const sent = await sentWith(request);
    const next = change(
      method,
      project,
      part,
      now,
      request.headers["if-match"],
      JSON.parse(sent || "{}") as object,
    );
    if (next === "Stale") return problem(412, "Precondition failed");
    if (typeof next === "string") return problem(409, next);
    if (next === null) return response.writeHead(204).end();
    example = next;
  } else if (method === "POST" && ended.delete(draftStartedBy(path))) {
    const draft = draftStartedBy(path);
    if (!(await sentWith(request)).includes("fromCurrentRevision")) {
      const started = exampleAt(`/v1/site-imports/${draft}`);
      response.writeHead(201, { "content-type": "application/json" });
      return response.end(JSON.stringify(started?.body));
    }
    const started: Edit = { removed: new Set(), added: [] };
    edits.set(draft, started);
    response.writeHead(201, { "content-type": "application/json" });
    return response.end(JSON.stringify(editOf(draft, started)));
  } else {
    const status = end(path, url.searchParams.get("discards"));
    if (status === 409) return problem(409, "Draft not named");
    if (status !== undefined && path.endsWith("/discard"))
      example = exampleAt(path.replace("/discard", ""));
    else if (status !== undefined) return response.writeHead(status).end();
  }
  if (method === "POST" && path === "/v1/sites/uploads") {
    response.writeHead(201, { "content-type": "application/json" });
    return response.end(JSON.stringify(uploadExample));
  }
  // An import's changes are refused, as when someone else changed it first.
  if (method === "POST" && /^\/v1\/site-imports\/[^/]+\/undo$/.test(path))
    return problem(412, "Precondition failed");
  if (example === undefined) return problem(404, "Not found");
  response.writeHead(200, { "content-type": example.type });
  response.end(JSON.stringify(example.body));
}
