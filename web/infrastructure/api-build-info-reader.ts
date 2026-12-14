import type { ApiClient } from "@solarlayout/api-client";
import type { BuildInfoReader } from "@/application/build-info/ports";
import { ApiError } from "./api-error";

/** Reads the build through the client generated from contracts/system.yaml. */
export function apiBuildInfoReader(client: ApiClient): BuildInfoReader {
  return {
    async read() {
      const { data, error, response } =
        await client.system.GET("/v1/build-info");
      if (data === undefined) throw new ApiError(response.status, error);
      return data;
    },
  };
}
