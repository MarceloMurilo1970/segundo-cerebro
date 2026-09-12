"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirPermissaoApi } from "@/auth/guard";
import { gerarAta, GeracaoAtaIndisponivel } from "@/dominio/gerar-ata";
import { salvarPrompt } from "@/dominio/atas-repo";
import { registrarAuditoria } from "@/auditoria/registro";

export type EstadoAta = { erro?: string; ok?: string };

const tituloSchema = z.string().trim().min(2, "Título muito curto.").max(240);
const transcricaoSchema = z
  .string()
  .trim()
  .min(20, "Transcrição muito curta.");

export async function gerarAtaAction(
  _prev: EstadoAta,
  formData: FormData,
): Promise<EstadoAta> {
  const sessao = await exigirPermissaoApi("ATAS", "C");

  const t = tituloSchema.safeParse(formData.get("titulo"));
  const tr = transcricaoSchema.safeParse(formData.get("transcricao"));
  if (!t.success) return { erro: t.error.issues[0]?.message };
  if (!tr.success) return { erro: tr.error.issues[0]?.message };

  try {
    const ata = await gerarAta(t.data, tr.data);
    await registrarAuditoria({
      autorId: sessao.usuario.id,
      acao: "GERAR_ATA",
      area: "ATAS",
      entidade: "ata",
      entidadeId: ata.id,
      valorNovo: { titulo: ata.titulo, promptVersao: ata.promptVersao },
    });
    revalidatePath("/admin/atas");
    return { ok: `Ata "${ata.titulo}" gerada em ${ata.mdDestino}.` };
  } catch (e) {
    if (e instanceof GeracaoAtaIndisponivel) {
      return { erro: e.message };
    }
    return { erro: e instanceof Error ? e.message : "Falha ao gerar ata." };
  }
}

const versaoSchema = z.string().trim().min(1).max(60);

export async function salvarPromptAction(formData: FormData): Promise<void> {
  const sessao = await exigirPermissaoApi("ATAS", "E");
  const versao = versaoSchema.parse(formData.get("versao"));
  const conteudo = String(formData.get("conteudo") ?? "").trim();
  const ativar = String(formData.get("ativar") ?? "") === "on";
  await salvarPrompt("GERACAO_ATA", versao, conteudo, ativar);
  await registrarAuditoria({
    autorId: sessao.usuario.id,
    acao: "SALVAR_PROMPT_ATA",
    area: "ATAS",
    entidade: "prompt_conversao",
    valorNovo: { versao, ativar },
  });
  revalidatePath("/admin/atas");
}
