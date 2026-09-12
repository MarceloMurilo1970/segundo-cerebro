import { NextResponse } from "next/server";
import { z } from "zod";
import { exigirPermissaoApi } from "@/auth/guard";
import { respostaErro } from "@/app/api/_erro";
import {
  estadoCredenciais,
  salvarCredencial,
  CHAVES_CREDENCIAL,
  CHAVES_SECRETAS,
  type ChaveCredencial,
} from "@/config/credenciais";
import { listarModelosIA, salvarModeloIA, type ServicoIA } from "@/config/modelos-ia";
import { registrarAuditoria } from "@/auditoria/registro";

export const dynamic = "force-dynamic";

/** GET → estado de credenciais (segredos mascarados) + modelos de IA. */
export async function GET() {
  try {
    await exigirPermissaoApi("INTEGRACOES", "L");
    const [credenciais, modelos] = await Promise.all([
      estadoCredenciais(),
      listarModelosIA(),
    ]);
    return NextResponse.json({ credenciais, modelos });
  } catch (e) {
    return respostaErro(e);
  }
}

const chaveSet = new Set<string>(CHAVES_CREDENCIAL);

const bodySchema = z.object({
  credenciais: z.record(z.string(), z.string()).optional(),
  modelos: z
    .array(
      z.object({
        servico: z.string(),
        fornecedor: z.string().nullable().optional(),
        modelo: z.string().nullable().optional(),
        versaoPrompt: z.string().nullable().optional(),
      }),
    )
    .optional(),
});

/**
 * POST → salva credenciais e modelos.
 * Regra write-only: segredo enviado em branco MANTÉM o valor atual (não apaga).
 */
export async function POST(request: Request) {
  try {
    const sessao = await exigirPermissaoApi("INTEGRACOES", "E");
    const json = await request.json();
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: "Payload inválido.", detalhe: parsed.error.issues },
        { status: 400 },
      );
    }

    const chavesAlteradas: string[] = [];

    if (parsed.data.credenciais) {
      for (const [chave, valor] of Object.entries(parsed.data.credenciais)) {
        if (!chaveSet.has(chave)) continue;
        // Segredo em branco = manter atual (write-only). Pula o salvamento.
        if (CHAVES_SECRETAS.has(chave) && valor.trim() === "") continue;
        await salvarCredencial(chave as ChaveCredencial, valor, sessao.usuario.id);
        chavesAlteradas.push(chave);
      }
    }

    if (parsed.data.modelos) {
      for (const m of parsed.data.modelos) {
        await salvarModeloIA(
          m.servico as ServicoIA,
          {
            fornecedor: m.fornecedor ?? null,
            modelo: m.modelo ?? null,
            versaoPrompt: m.versaoPrompt ?? null,
          },
          sessao.usuario.id,
        );
        chavesAlteradas.push(`modelo:${m.servico}`);
      }
    }

    // Auditoria: registra só os NOMES das chaves alteradas, nunca os valores.
    await registrarAuditoria({
      autorId: sessao.usuario.id,
      papel: sessao.usuario.papeis.join(","),
      acao: "SALVAR_INTEGRACOES",
      area: "INTEGRACOES",
      valorNovo: { chaves: chavesAlteradas },
    });

    return NextResponse.json({ ok: true, alteradas: chavesAlteradas });
  } catch (e) {
    return respostaErro(e);
  }
}
