import { NextResponse, type NextRequest } from "next/server";

const COOKIE_SESSAO = "sc_sessao";

/**
 * Middleware de borda: protege /admin/*. Roda ANTES de tudo, inclusive nas
 * navegações client-side (RSC) do App Router — onde o redirect() dentro de
 * Server Components não produz um redirect HTTP confiável atrás do proxy.
 *
 * Aqui só checamos a PRESENÇA do cookie de sessão (não dá para tocar o banco
 * no edge). A validação real (sessão no banco + RBAC) continua nos guards dos
 * Server Components. Sem cookie → redireciona ao login de forma limpa.
 */
export function middleware(request: NextRequest) {
  const tem = request.cookies.has(COOKIE_SESSAO);
  if (tem) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";

  // Para navegação RSC, um 307 normal é interpretado corretamente pelo cliente.
  return NextResponse.redirect(url, { status: 307 });
}

export const config = {
  // Protege todas as rotas /admin (páginas e subrotas).
  matcher: ["/admin/:path*"],
};
