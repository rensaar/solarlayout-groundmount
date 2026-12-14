import type { ApiClient } from "@solarlayout/api-client";
import type { MeReader } from "@/application/me/ports";
import { ApiError } from "./api-error";

/** Reads GET /v1/me through the client generated from contracts/tenancy.yaml. */
export function apiMeReader(client: ApiClient): MeReader {
  return {
    async read() {
      const { data, error, response } = await client.tenancy.GET("/v1/me");
      if (data === undefined) throw new ApiError(response.status, error);
      return data;
    },
  };
}
