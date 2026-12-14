import { createApiClient } from "@solarlayout/api-client";
import { describe, expect, it } from "vitest";
import { apiMeReader } from "./api-me-reader";
import { ApiError } from "./api-error";

const answering = (status: number, body: unknown, type: string) => {
  const sent: Request[] = [];
  const client = createApiClient({
    baseUrl: "http://api.test",
    sessionToken: "session-token",
    fetch: (input) => {
      sent.push(input as Request);
      return Promise.resolve(
        new Response(JSON.stringify(body), {
          status,
          headers: { "content-type": type },
        }),
      );
    },
  });
  return { reader: apiMeReader(client), sent };
};

describe("apiMeReader", () => {
  it("sends the session token as a bearer token and returns the caller", async () => {
    const me = {
      user: { id: "usr_01kcf0x2e8fzr9q3n5t7v9w1y3", email: "asha@example.com" },
      tenant: { id: "ten_01kcf0x2e8fzr9q3n5t7v9w1y4", name: "Rao Solar" },
      role: "admin",
      permissions: ["member:invite"],
      staff: false,
    };
    const { reader, sent } = answering(200, me, "application/json");

    await expect(reader.read()).resolves.toEqual(me);
    expect(sent[0]?.headers.get("authorization")).toBe("Bearer session-token");
  });

  it("turns a refusal into an ApiError that keeps the status", async () => {
    const problem = {
      type: "urn:solarlayout:problem:organisation-required",
      title: "x",
      status: 403,
      detail: "y",
    };
    const read = answering(
      403,
      problem,
      "application/problem+json",
    ).reader.read();

    await expect(read).rejects.toBeInstanceOf(ApiError);
    await expect(read).rejects.toMatchObject({ status: 403 });
  });
});
