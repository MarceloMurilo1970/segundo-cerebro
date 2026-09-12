import { NextResponse } from "next/server";
import { verificarCredenciais } from "@/auth/login";
import { novaSessao, marcarAcesso } from "@/auth/sessao";

export const dynamic = "force-dynamic";

/**
 * Login via form POST. Cria a sessão e seta o cookie NA MESMA resposta do
 * redirect (303 → /admin). Fazer isso numa route handler — e não num Server
 * Action com redirect() — garante que o Set-Cookie acompanhe o redirect de
 * forma confiável atrás do proxy (Traefik/HTTPS).
 */
export async function POST(request: Request) {
  const form = await request.formData();
  const email = String(form.get("email") ?? "").trim();
  const senha = String(form.get("senha") ?? "");

  const origem = new URL(request.url);
  const resultado = await verificarCredenciais(email, senha);

  if (!resultado.ok) {
    const url = new URL("/login", origem);
    url.searchParams.set("erro", resultado.motivo);
    return NextResponse.redirect(url, { status: 303 });
  }

  // Detecta HTTPS real atrás do proxy para marcar o cookie como secure.
  const proto =
    request.headers.get("x-forwarded-proto") ?? origem.protocol.replace(":", "");
  const secure = proto === "https" || process.env.NODE_ENV === "production";

  const cookie = await novaSessao(resultado.usuarioId, {
    userAgent: request.headers.get("user-agent") ?? undefined,
    ip: request.headers.get("x-forwarded-for") ?? undefined,
    secure,
  });
  await marcarAcesso(resultado.usuarioId);

  const resp = NextResponse.redirect(new URL("/admin", origem), {
    status: 303,
  });
  resp.cookies.set(cookie.nome, cookie.valor, {
    ...cookie.opcoes,
    expires: cookie.expiraEm,
  });
  return resp;
}
