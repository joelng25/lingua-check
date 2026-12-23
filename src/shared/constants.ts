export function resolveApiUrl(apiUrl: string): string {
  const trimmed = apiUrl.trim();
  if(!trimmed) throw new Error("Configure your own LanguageTool server URL");

  const url = new URL(trimmed);
  const hostname = url.hostname.replace(/\.$/, "");
  if(hostname === "languagetool.org" || hostname.endsWith(".languagetool.org")) throw new Error("The public LanguageTool service is not supported; configure your own server");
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
