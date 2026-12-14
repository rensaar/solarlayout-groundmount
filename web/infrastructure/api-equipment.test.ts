import { createApiClient } from "@solarlayout/api-client";
import { describe, expect, it } from "vitest";
import { ApiError } from "./api-error";
import { apiEquipment } from "./api-equipment";

const ID = "invrt_01kc7v2m3n4p5q6r7s8t9v0w1z";
const file = { key: "tenants/ten_x/uploads/a.OND", fileName: "a.OND" };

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
  return { equipment: apiEquipment(client), sent };
};

const problem = (status: number, code: string, extra: object = {}) => ({
  type: `urn:solarlayout:problem:${code}`,
  title: "x",
  status,
  detail: "x",
  ...extra,
});

const path = (request: Request | undefined) => new URL(request!.url).pathname;

describe("apiEquipment", () => {
  it("reads the kind's catalog and pages by the next link's cursor", async () => {
    const { equipment, sent } = answering(200, {
      items: [],
      next: "/v1/equipment/inverters?catalog=global&limit=50&cursor=AZ0sXgnL7xqm5mSFpwVJhQ",
    });

    const page = await equipment.page("inverters", "global");

    expect(page.nextCursor).toBe("AZ0sXgnL7xqm5mSFpwVJhQ");
    expect(path(sent[0])).toBe("/v1/equipment/inverters");
    expect(new URL(sent[0]!.url).searchParams.get("catalog")).toBe("global");
  });

  it("changes the global catalog through the staff API", async () => {
    const { equipment, sent } = answering(201, { id: ID });

    await equipment.importFile("inverters", "global", file, "key-1");
    await equipment.startUpload("global", "a.OND", 2048);

    expect(path(sent[0])).toBe("/v1/admin/equipment/inverters");
    expect(sent[0]?.headers.get("idempotency-key")).toBe("key-1");
    expect(path(sent[1])).toBe("/v1/admin/equipment/uploads");
  });

  it("sends the version read as If-Match, and a changed item is stale", async () => {
    const { equipment, sent } = answering(
      412,
      problem(412, "precondition-failed"),
    );

    const outcome = await equipment.revise("inverters", "tenant", ID, 4, file);

    expect(outcome).toEqual({ ok: false, reason: "stale" });
    expect(path(sent[0])).toBe(`/v1/equipment/inverters/${ID}/revisions`);
    expect(sent[0]?.headers.get("if-match")).toBe('"4"');
  });

  it("passes on what a file lacks, by its PVsyst names", async () => {
    const { equipment } = answering(
      422,
      problem(422, "equipment-file-incomplete", { values: ["PNom", "Voc"] }),
    );

    await expect(
      equipment.importFile("pv-modules", "tenant", file, "key-2"),
    ).resolves.toEqual({
      ok: false,
      reason: "file",
      problem: "equipment-file-incomplete",
      values: ["PNom", "Voc"],
    });
  });

  it("knows an archived item takes no change", async () => {
    const { equipment } = answering(409, problem(409, "item-archived"));

    await expect(
      equipment.archive("inverters", "tenant", ID, 2),
    ).resolves.toEqual({ ok: false, reason: "archived" });
  });

  it("answers a file too large with its limit", async () => {
    const { equipment } = answering(
      422,
      problem(422, "invalid-request", {
        errors: [{ field: "sizeBytes", code: "too-large", limit: 262144 }],
      }),
    );

    await expect(
      equipment.startUpload("tenant", "a.PAN", 300_000),
    ).resolves.toEqual({
      ok: false,
      reason: "invalid",
      problems: [{ field: "sizeBytes", code: "too-large", limit: 262144 }],
    });
  });

  it("throws on an answer a person cannot act on", async () => {
    await expect(
      answering(500, problem(500, "internal")).equipment.copy(
        "pv-modules",
        "modl_01kc7v2m3n4p5q6r7s8t9v0w1z",
        "key-3",
      ),
    ).rejects.toBeInstanceOf(ApiError);
  });
});
