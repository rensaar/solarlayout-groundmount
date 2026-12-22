import { createApiClient } from "@solarlayout/api-client";
import { describe, expect, it } from "vitest";
import { ApiError } from "./api-error";
import { apiProjects } from "./api-projects";

const project = {
  id: "prj_01kc7v2m3n4p5q6r7s8t9v0w1z",
  name: "Bhadla Phase 2",
  state: "active",
  version: 3,
  createdAt: "2026-12-10T06:15:00Z",
  updatedAt: "2026-12-14T09:30:00Z",
};

const answering = (status: number, body: unknown) => {
  const sent: Request[] = [];
  const client = createApiClient({
    baseUrl: "http://api.test",
    sessionToken: "session-token",
    fetch: (input) => {
      sent.push(input as Request);
      return Promise.resolve(
        new Response(JSON.stringify(body), {
          status,
          headers: {
            "content-type":
              status < 300 ? "application/json" : "application/problem+json",
          },
        }),
      );
    },
  });
  return { projects: apiProjects(client), sent };
};

const problem = (status: number, extra: object = {}) => ({
  type: "urn:solarlayout:problem:x",
  title: "x",
  status,
  detail: "x",
  ...extra,
});

describe("apiProjects", () => {
  it("pages by the cursor of the API's next link", async () => {
    const { projects, sent } = answering(200, {
      items: [project],
      next: "/v1/projects?state=active&limit=50&cursor=AZ0sXgnL7xqm5mSFpwVJhQ",
    });

    const page = await projects.page("active", {
      cursor: "AZ0sXgnL7xqm5mSFpwVJhR",
    });

    expect(page.nextCursor).toBe("AZ0sXgnL7xqm5mSFpwVJhQ");
    expect(new URL(sent[0]!.url).searchParams.get("cursor")).toBe(
      "AZ0sXgnL7xqm5mSFpwVJhR",
    );
  });

  it("finds nothing where the API says not found", async () => {
    await expect(
      answering(404, problem(404)).projects.find(project.id),
    ).resolves.toBeNull();
  });

  it("sends the idempotency key with a create", async () => {
    const { projects, sent } = answering(201, { ...project, version: 0 });

    const created = await projects.create({ name: "Bhadla Phase 2" }, "key-1");

    expect(created).toEqual({ ok: true, project: { ...project, version: 0 } });
    expect(sent[0]?.headers.get("idempotency-key")).toBe("key-1");
  });

  it("sends the version read as If-Match, and a changed project is stale", async () => {
    const { projects, sent } = answering(412, problem(412));

    const outcome = await projects.updateDetails(project, {
      name: "Bhadla",
    });

    expect(outcome).toEqual({ ok: false, reason: "stale" });
    expect(sent[0]?.headers.get("if-match")).toBe('"3"');
  });

  it("returns the broken rules by field, and a refusal for a role without the right", async () => {
    const errors = [
      { field: "name", code: "too-long", detail: "x", limit: 120 },
    ];
    await expect(
      answering(422, problem(422, { errors })).projects.create(
        { name: "x" },
        "key-2",
      ),
    ).resolves.toEqual({ ok: false, reason: "invalid", problems: errors });
    await expect(
      answering(403, problem(403)).projects.create({ name: "x" }, "key-3"),
    ).resolves.toEqual({ ok: false, reason: "denied" });
  });

  it("turns any other answer into an ApiError", async () => {
    // A reused key is a 422 with no field errors: the form never sends one.
    await expect(
      answering(422, problem(422)).projects.create({ name: "x" }, "key-4"),
    ).rejects.toBeInstanceOf(ApiError);
    await expect(
      answering(500, problem(500)).projects.page("active"),
    ).rejects.toBeInstanceOf(ApiError);
  });
});
