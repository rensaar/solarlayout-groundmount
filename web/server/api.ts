import "server-only";

/** The backend's origin, as this server reaches it. Never sent to the browser. */
export function apiBaseUrl(): string {
  const baseUrl = process.env.API_BASE_URL;
  if (!baseUrl)
    throw new Error("API_BASE_URL is not set (DEVELOPMENT.md, .env)");
  return baseUrl;
}
