import { NextResponse } from "next/server";
import { verificarCredenciais } from "@/auth/login";
import { novaSessao, marcarAcesso } from "@/auth/sessao";
import { baseExterna } from "@/app/api/_base-url";

export const dynamic = "force-dynamic";

/**
 * Login via form POST. Cria a sessão e seta o cookie NA MESMA resposta do
 * redirect (303 → /admin), garantindo que o Set-Cookie acompanhe o redirect
 * atrás do proxy (Traefik/HTTPS). Redireciona para a base externa correta.
 */
export async function POST(request: Request) {
  const form = await request.formData();
  const email = String(form.get("email") ?? "").trim();
  const senha = String(form.get("senha") ?? "");

  const base = baseExterna(request);
  const resultado = await verificarCredenciais(email, senha);

  if (!resultado.ok) {
    return NextResponse.redirect(
      `${base}/login?erro=${encodeURIComponent(resultado.motivo)}`,
      { status: 303 },
    );
  }

  const secure = base.startsWith("https://") || process.env.NODE_ENV === "production";

  const cookie = await novaSessao(resultado.usuarioId, {
    userAgent: request.headers.get("user-agent") ?? undefined,
    ip: request.headers.get("x-forwarded-for") ?? undefined,
    secure,
  });
  await marcarAcesso(resultado.usuarioId);

  const resp = NextResponse.redirect(`${base}/admin`, { status: 303 });
  resp.cookies.set(cookie.nome, cookie.valor, {
    ...cookie.opcoes,
    expires: cookie.expiraEm,
  });
  return resp;
}
