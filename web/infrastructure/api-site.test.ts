import { createApiClient } from "@solarlayout/api-client";
import { describe, expect, it } from "vitest";
import { ApiError } from "./api-error";
import { apiSite } from "./api-site";

type Answer = { status: number; body: unknown };

/** A client whose requests get these answers, in order. */
const answering = (...answers: Answer[]) => {
  const sent: Request[] = [];
  const client = createApiClient({
    baseUrl: "http://api.test",
    sessionToken: "session-token",
    fetch: (input) => {
      sent.push(input as Request);
      const { status, body } = answers[sent.length - 1] ?? answers[0]!;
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
  return { site: apiSite(client), sent };
};

const problem = (status: number, code: string, extra: object = {}) => ({
  type: `urn:solarlayout:problem:${code}`,
  title: "x",
  status,
  detail: "x",
  ...extra,
});

const draft = { importId: "simp_01", version: 4 };
const file = { key: "tenants/t/sites/1/land.kmz", fileName: "land.kmz" };

describe("apiSite", () => {
  it("gives a refused file's code and the land file limit it carries", async () => {
    const { site } = answering({
      status: 422,
      body: problem(422, "land-file-too-large", { limit: 26_214_400 }),
    });

    await expect(site.startImport("prj_01", file, "key-1")).resolves.toEqual({
      ok: false,
      reason: "file",
      problem: "land-file-too-large",
      limit: 26_214_400,
    });
  });

  it("treats a code it does not know as an error, not as a file problem", async () => {
    const { site } = answering({
      status: 422,
      body: problem(422, "something-new"),
    });

    await expect(
      site.startImport("prj_01", file, "key-1"),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it("gives an added obstacle's place with the draft it is in", async () => {
    const { site, sent } = answering({
      status: 200,
      body: { import: { id: "simp_01", version: 5 }, place: 11 },
    });
    const geometry = { type: "Point", coordinates: [75, 25] } as const;

    await expect(
      site.addObstacle(draft, "tree", { ...geometry, coordinates: [75, 25] }),
    ).resolves.toEqual({
      ok: true,
      import: { id: "simp_01", version: 5 },
      place: 11,
    });
    expect(sent[0]?.headers.get("if-match")).toBe('"4"');
  });

  it("tells a start that a change in progress refuses from an error", async () => {
    const { site } = answering({
      status: 409,
      body: problem(409, "change-in-progress", { importId: "simp_01" }),
    });

    await expect(site.startEdit("prj_01", "key-1")).resolves.toEqual({
      ok: false,
      reason: "change-in-progress",
    });
  });

  it("tells a role that may not upload from an error", async () => {
    const { site } = answering({
      status: 403,
      body: problem(403, "forbidden"),
    });

    await expect(site.landFileLimit()).resolves.toBeNull();
    await expect(site.startUpload("land.kmz", 10)).resolves.toEqual({
      ok: false,
      reason: "denied",
    });
  });

  it("gives the limit an upload is over", async () => {
    const { site } = answering({
      status: 422,
      body: problem(422, "validation-failed", {
        errors: [
          { field: "sizeBytes", code: "too-large", detail: "x", limit: 1_000 },
        ],
      }),
    });

    await expect(site.startUpload("land.kmz", 1_001)).resolves.toEqual({
      ok: false,
      reason: "too-large",
      limit: 1_000,
    });
  });

  it("sends a change with the version it was made from, and reports a newer one", async () => {
    const { site, sent } = answering({ status: 412, body: problem(412, "x") });

    await expect(site.mark(draft, { places: [3] }, "plot")).resolves.toEqual({
      ok: false,
      reason: "stale",
    });
    expect(sent[0]?.headers.get("If-Match")).toBe('"4"');
  });

  it("gives the import as it is after a mark, and what the mark passed over", async () => {
    const passedOver = [{ cause: "point-not-plot", count: 2 }];
    const { site } = answering({
      status: 200,
      body: { import: { id: "simp_01", version: 5 }, passedOver },
    });

    await expect(site.mark(draft, { places: [3] }, "plot")).resolves.toEqual({
      ok: true,
      import: { id: "simp_01", version: 5 },
      passedOver,
    });
  });

  it("tells a site that changed from one that is gone, so the page asks again or leaves", async () => {
    const { site, sent } = answering(
      { status: 412, body: problem(412, "precondition-failed") },
      { status: 409, body: problem(409, "draft-not-named") },
      { status: 409, body: problem(409, "project-archived") },
      { status: 404, body: problem(404, "not-found") },
    );
    const removal = { siteId: "site_01", version: 2, discards: "simp_01" };

    const reasons = [];
    for (let i = 0; i < 4; i++) reasons.push(await site.remove(removal));

    expect(reasons).toEqual(
      ["changed", "changed", "closed", "closed"].map((reason) => ({
        ok: false,
        reason,
      })),
    );
    expect(sent[0]?.headers.get("If-Match")).toBe('"2"');
    expect(new URL(sent[0]!.url).searchParams.get("discards")).toBe("simp_01");
  });

  it("tells a closed draft from a change the draft refuses, and why", async () => {
    const passedOver = [{ cause: "not-that-type", count: 1 }];
    const { site } = answering(
      { status: 409, body: problem(409, "site-import-closed") },
      { status: 422, body: problem(422, "cannot-be-that", { passedOver }) },
    );

    await expect(site.markAsNew(draft, 3)).resolves.toEqual({
      ok: false,
      reason: "closed",
    });
    await expect(site.mark(draft, { places: [3] }, "plot")).resolves.toEqual({
      ok: false,
      reason: "refused",
      problem: "cannot-be-that",
      passedOver,
    });
  });

  it("gives both figures of a choice with too much land", async () => {
    const tooMuchLand = {
      area: { value: 124_503_000, unit: "m2" },
      limit: { value: 100_000_000, unit: "m2" },
    };
    const { site } = answering({
      status: 422,
      body: problem(422, "too-much-land", { tooMuchLand }),
    });

    await expect(
      site.acceptOutlines(draft, { numbers: [1], places: [] }),
    ).resolves.toEqual({
      ok: false,
      reason: "too-much-land",
      tooMuchLand,
    });
  });

  it("says which rule a refused fact breaks", async () => {
    const { site } = answering({
      status: 422,
      body: problem(422, "validation-failed", {
        errors: [{ field: "obstacle.canopyWidth", code: "not-positive" }],
      }),
    });

    await expect(site.describe(draft, 3, { name: "Tree" })).resolves.toEqual({
      ok: false,
      reason: "refused",
      problem: "not-positive",
    });
  });

  it("names what stops a confirmation, as the backend counts it", async () => {
    const blockers = [{ kind: "open-defect", count: 1 }];
    const { site } = answering({
      status: 409,
      body: problem(409, "site-import-not-ready", { problems: blockers }),
    });

    await expect(site.confirm(draft)).resolves.toEqual({
      ok: false,
      reason: "not-ready",
      blockers,
    });
  });
});
