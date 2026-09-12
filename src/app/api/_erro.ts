import { NextResponse } from "next/server";
import { ErroAutorizacao } from "@/auth/guard";

/** Converte exceções conhecidas em respostas JSON. Uso em catch de rotas API. */
export function respostaErro(e: unknown): NextResponse {
  if (e instanceof ErroAutorizacao) {
    return NextResponse.json({ erro: e.message }, { status: e.httpStatus });
  }
  const msg = e instanceof Error ? e.message : "Erro interno.";
  console.error("[api] erro:", msg);
  return NextResponse.json({ erro: "Erro interno." }, { status: 500 });
}
