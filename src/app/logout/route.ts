import { NextResponse } from "next/server";
import { destruirSessao } from "@/auth/sessao";
import { baseExterna } from "@/app/api/_base-url";

export const dynamic = "force-dynamic";

/**
 * Logout SOMENTE por POST. Um GET aqui seria destrutivo e — pior — o Next faz
 * prefetch de links GET, o que destruiria a sessão logo após o login. Por isso
 * não há handler GET, e o botão "Sair" usa <form method="post">.
 */
export async function POST(request: Request) {
  await destruirSessao();
  return NextResponse.redirect(`${baseExterna(request)}/login`, {
    status: 303,
  });
}
