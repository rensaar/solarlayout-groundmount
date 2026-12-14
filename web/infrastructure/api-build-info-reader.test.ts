import { createApiClient } from "@solarlayout/api-client";
import { describe, expect, it } from "vitest";
import { apiBuildInfoReader } from "./api-build-info-reader";
import { ApiError } from "./api-error";

const answering = (status: number, body: unknown, type: string) =>
  createApiClient({
    baseUrl: "http://api.test",
    fetch: () =>
      Promise.resolve(
        new Response(JSON.stringify(body), {
          status,
          headers: { "content-type": type },
        }),
      ),
  });

describe("apiBuildInfoReader", () => {
  it("returns the build the API sends", async () => {
    const build = {
      version: "0.1.0",
      commit: "732d89f0c1e5b6a4d3f2e1d0c9b8a7f6e5d4c3b2",
    };

    await expect(
      apiBuildInfoReader(answering(200, build, "application/json")).read(),
    ).resolves.toEqual(build);
  });

  it("turns a problem into an ApiError that keeps the status, not the server's text", async () => {
    const problem = {
      type: "urn:solarlayout:problem:service-unavailable",
      title: "x",
      status: 503,
      detail: "y",
    };
    const read = apiBuildInfoReader(
      answering(503, problem, "application/problem+json"),
    ).read();

    await expect(read).rejects.toBeInstanceOf(ApiError);
    await expect(read).rejects.toMatchObject({
      status: 503,
      message: "API request failed with status 503",
    });
  });
});
