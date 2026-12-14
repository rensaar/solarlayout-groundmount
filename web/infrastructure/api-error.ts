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
