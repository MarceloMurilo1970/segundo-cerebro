import { NextResponse } from "next/server";
import { destruirSessao } from "@/auth/sessao";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  await destruirSessao();
  return NextResponse.redirect(new URL("/login", request.url));
}

export async function POST(request: Request) {
  await destruirSessao();
  return NextResponse.redirect(new URL("/login", request.url));
}
