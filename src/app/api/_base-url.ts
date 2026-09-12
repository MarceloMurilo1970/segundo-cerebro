/**
 * Base URL EXTERNA (a que o navegador vê). Atrás do Traefik, request.url traz o
 * host interno (0.0.0.0:3000); por isso priorizamos X-Forwarded-* e APP_URL.
 * Redirecionar para o host interno faria o navegador não chegar a lugar nenhum.
 */
export function baseExterna(request: Request): string {
  const xfHost = request.headers.get("x-forwarded-host");
  const xfProto = request.headers.get("x-forwarded-proto");
  if (xfHost) {
    const proto = (xfProto ?? "https").split(",")[0]!.trim();
    const host = xfHost.split(",")[0]!.trim();
    return `${proto}://${host}`;
  }
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, "");
  return new URL(request.url).origin;
}
