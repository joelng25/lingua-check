export const DEFAULT_API_URL = "https://api.languagetool.org/v2/check";

export function resolveApiUrl(apiUrl: string): string {
  const trimmed = apiUrl.trim() || DEFAULT_API_URL;

  const url = new URL(trimmed);
  if (url.username || url.password || url.search || url.hash ||
      (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))) {
    throw new Error("Use HTTPS or a local HTTP server without credentials, query or fragment");
  }

  if (trimmed.endsWith("/check")) {
    return trimmed;
  }

  if (trimmed.endsWith("/v2")) {
    return `${trimmed}/check`;
  }

  return `${trimmed.replace(/\/$/, "")}/v2/check`;
}
