import { NextResponse } from "next/server";
import { z } from "zod";
import { exigirPermissaoApi } from "@/auth/guard";
import { respostaErro } from "@/app/api/_erro";
import { testarEmail } from "@/email/cliente";
import { testarIA } from "@/ia/cliente";
import { testarGraph } from "@/dominio/graph/cliente";
import type { ServicoIA } from "@/config/modelos-ia";

export const dynamic = "force-dynamic";

const schema = z.object({
  alvo: z.enum(["email", "ia", "graph"]),
  servico: z.string().optional(),
});

/** POST → testa uma integração (e-mail ou IA) com a config atual. */
export async function POST(request: Request) {
  try {
    await exigirPermissaoApi("INTEGRACOES", "A");
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ erro: "Payload inválido." }, { status: 400 });
    }

    if (parsed.data.alvo === "email") {
      const r = await testarEmail();
      return NextResponse.json(r);
    }

    if (parsed.data.alvo === "graph") {
      const r = await testarGraph();
      return NextResponse.json(r);
    }

    const servico = (parsed.data.servico ?? "CONVERSACAO") as ServicoIA;
    const r = await testarIA(servico);
    return NextResponse.json(r);
  } catch (e) {
    return respostaErro(e);
  }
}
