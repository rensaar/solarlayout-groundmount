const PROBLEM = "urn:solarlayout:problem:";

/** The code of the API's problem: urn:solarlayout:problem:<code>. */
export function problemCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("type" in error))
    return undefined;
  const { type } = error;
  return typeof type === "string" && type.startsWith(PROBLEM)
    ? type.slice(PROBLEM.length)
    : undefined;
}

/**
 * A request the API answered with an error. The message is for logs only:
 * a page shows its own catalog text, never the server's.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly problem: unknown,
  ) {
    super(`API request failed with status ${String(status)}`);
    this.name = "ApiError";
  }
}
