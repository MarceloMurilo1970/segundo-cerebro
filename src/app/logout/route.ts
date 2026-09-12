import { NextResponse } from "next/server";
import { destruirSessao } from "@/auth/sessao";
import { baseExterna } from "@/app/api/_base-url";

export const dynamic = "force-dynamic";

async function sair(request: Request) {
  await destruirSessao();
  // Redireciona para a base externa (não o host interno do container).
  return NextResponse.redirect(`${baseExterna(request)}/login`, {
    status: 303,
  });
}

export async function GET(request: Request) {
  return sair(request);
}

export async function POST(request: Request) {
  return sair(request);
}
