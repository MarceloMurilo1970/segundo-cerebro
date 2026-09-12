import { NextResponse } from "next/server";
import { verificarCredenciais } from "@/auth/login";
import { novaSessao, marcarAcesso } from "@/auth/sessao";
import { baseExterna } from "@/app/api/_base-url";

export const dynamic = "force-dynamic";

/**
 * Login via form POST.
 *
 * Importante: o cookie de sessão é setado numa resposta HTML 200 (NÃO num
 * redirect 3xx). Alguns navegadores descartam Set-Cookie em respostas de
 * redirect a um POST — o que fazia a sessão "não colar". Aqui setamos o cookie
 * numa página 200 mínima que redireciona no cliente (meta refresh + script).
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

  // secure só quando a origem externa é HTTPS. Em localhost (HTTP) o cookie
  // secure seria descartado pelo navegador.
  const secure = base.startsWith("https://");

  const cookie = await novaSessao(resultado.usuarioId, {
    userAgent: request.headers.get("user-agent") ?? undefined,
    ip: request.headers.get("x-forwarded-for") ?? undefined,
    secure,
  });
  await marcarAcesso(resultado.usuarioId);

  const destino = `${base}/admin`;
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta http-equiv="refresh" content="0;url=${destino}">
<title>Entrando…</title></head>
<body style="background:#0f1115;color:#e6e8eb;font-family:system-ui;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">
<p>Entrando…</p>
<script>location.replace(${JSON.stringify(destino)})</script>
</body></html>`;

  const resp = new NextResponse(html, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
  resp.cookies.set(cookie.nome, cookie.valor, {
    ...cookie.opcoes,
    expires: cookie.expiraEm,
  });
  return resp;
}
