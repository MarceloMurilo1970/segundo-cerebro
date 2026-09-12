"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirPermissaoApi } from "@/auth/guard";
import { gravarMd } from "@/dominio/base-store";
import { gerarIndices } from "@/dominio/indices";
import { backupGit } from "@/dominio/backup";
import { registrarAuditoria } from "@/auditoria/registro";

const caminhoSchema = z
  .string()
  .trim()
  .min(1)
  .max(2000)
  // anti path-traversal: sem "..", sem barra inicial absoluta.
  .refine((c) => !c.includes(".."), "Caminho inválido.")
  .refine((c) => c.endsWith(".md"), "Só arquivos .md.");

export async function salvarMdAction(formData: FormData): Promise<void> {
  const sessao = await exigirPermissaoApi("BASE", "E");
  const caminho = caminhoSchema.parse(formData.get("arquivo"));
  const conteudo = String(formData.get("conteudo") ?? "");
  // gravarMd versiona a versão anterior em _versoes/ automaticamente.
  await gravarMd(caminho, conteudo);
  await registrarAuditoria({
    autorId: sessao.usuario.id,
    acao: "EDITAR_MD",
    area: "BASE",
    entidade: "arquivo_md",
    entidadeId: caminho,
  });
  revalidatePath("/admin/base");
}

export async function gerarIndicesAction(): Promise<void> {
  const sessao = await exigirPermissaoApi("BASE", "A");
  const r = await gerarIndices();
  await registrarAuditoria({
    autorId: sessao.usuario.id,
    acao: "GERAR_INDICES",
    area: "BASE",
    valorNovo: { arquivos: r.arquivos, itens: r.itens },
  });
  revalidatePath("/admin/base");
}

export async function backupAction(): Promise<void> {
  const sessao = await exigirPermissaoApi("BASE", "A");
  const r = await backupGit();
  await registrarAuditoria({
    autorId: sessao.usuario.id,
    acao: "BACKUP_GIT",
    area: "BASE",
    valorNovo: { ok: r.ok, detalhe: r.detalhe },
  });
  revalidatePath("/admin/base");
}
