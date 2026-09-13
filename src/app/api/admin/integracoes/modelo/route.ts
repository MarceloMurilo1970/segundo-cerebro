import { NextResponse } from "next/server";
import { z } from "zod";
import { exigirPermissaoApi } from "@/auth/guard";
import { respostaErro } from "@/app/api/_erro";
import {
  buscarModeloIA,
  salvarModeloIA,
  type ServicoIA,
} from "@/config/modelos-ia";
import { registrarAuditoria } from "@/auditoria/registro";

export const dynamic = "force-dynamic";

const SERVICOS = new Set<ServicoIA>([
  "CONVERSACAO",
  "EXTRACAO",
  "TRADUCAO",
  "GERACAO_ATA",
  "OCR",
]);

const schema = z.object({
  servico: z.string(),
  fornecedor: z.string().trim().min(1),
  modelo: z.string().trim().min(1),
  versaoPrompt: z.string().trim().optional(),
});

/**
 * POST → troca o fornecedor/modelo ATIVO de um serviço ("Aplicar com
 * confirmação" no padrão PRIME). A confirmação é feita na UI; aqui registramos
 * a troca com valor anterior/novo na auditoria.
 */
export async function POST(request: Request) {
  try {
    const sessao = await exigirPermissaoApi("INTEGRACOES", "A");
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success || !SERVICOS.has(parsed.data.servico as ServicoIA)) {
      return NextResponse.json(
        { erro: "Serviço/dados inválidos." },
        { status: 400 },
      );
    }
    const servico = parsed.data.servico as ServicoIA;

    const anterior = await buscarModeloIA(servico);
    await salvarModeloIA(
      servico,
      {
        fornecedor: parsed.data.fornecedor,
        modelo: parsed.data.modelo,
        versaoPrompt: parsed.data.versaoPrompt ?? anterior?.versaoPrompt ?? null,
      },
      sessao.usuario.id,
    );

    await registrarAuditoria({
      autorId: sessao.usuario.id,
      papel: sessao.usuario.papeis.join(","),
      acao: "TROCAR_MODELO_IA",
      area: "INTEGRACOES",
      entidade: "config_modelo_ia",
      entidadeId: servico,
      valorAnterior: anterior
        ? { fornecedor: anterior.fornecedor, modelo: anterior.modelo }
        : null,
      valorNovo: {
        fornecedor: parsed.data.fornecedor,
        modelo: parsed.data.modelo,
      },
    });

    const atual = await buscarModeloIA(servico);
    return NextResponse.json({ ok: true, modelo: atual });
  } catch (e) {
    return respostaErro(e);
  }
}
