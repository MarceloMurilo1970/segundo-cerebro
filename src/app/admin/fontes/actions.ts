"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirPermissaoApi } from "@/auth/guard";
import {
  criarFonte,
  atualizarFonte,
  removerFonte,
  setRaiz,
} from "@/dominio/fontes-repo";
import { registrarAuditoria } from "@/auditoria/registro";

const nomeSchema = z.string().trim().min(2).max(120);
const caminhoSchema = z.string().trim().min(1).max(2000);

export async function definirRaizAction(formData: FormData): Promise<void> {
  const sessao = await exigirPermissaoApi("FONTES", "E");
  const raiz = caminhoSchema.parse(formData.get("raiz"));
  await setRaiz(raiz, sessao.usuario.id);
  await registrarAuditoria({
    autorId: sessao.usuario.id,
    acao: "DEFINIR_RAIZ",
    area: "FONTES",
    valorNovo: { raiz },
  });
  revalidatePath("/admin/fontes");
}

export async function criarFonteAction(formData: FormData): Promise<void> {
  const sessao = await exigirPermissaoApi("FONTES", "C");
  const nome = nomeSchema.parse(formData.get("nome"));
  const caminho = caminhoSchema.parse(formData.get("caminho"));
  const f = await criarFonte(nome, caminho);
  await registrarAuditoria({
    autorId: sessao.usuario.id,
    acao: "CRIAR_FONTE",
    area: "FONTES",
    entidade: "fonte_monitorada",
    entidadeId: f.id,
    valorNovo: { nome, caminho },
  });
  revalidatePath("/admin/fontes");
}

export async function alternarFonteAction(formData: FormData): Promise<void> {
  const sessao = await exigirPermissaoApi("FONTES", "A");
  const id = String(formData.get("id") ?? "");
  const ativa = String(formData.get("ativa") ?? "") === "true";
  await atualizarFonte(id, { ativa });
  await registrarAuditoria({
    autorId: sessao.usuario.id,
    acao: "ALTERNAR_FONTE",
    area: "FONTES",
    entidade: "fonte_monitorada",
    entidadeId: id,
    valorNovo: { ativa },
  });
  revalidatePath("/admin/fontes");
}

export async function removerFonteAction(formData: FormData): Promise<void> {
  const sessao = await exigirPermissaoApi("FONTES", "E");
  const id = String(formData.get("id") ?? "");
  await removerFonte(id);
  await registrarAuditoria({
    autorId: sessao.usuario.id,
    acao: "REMOVER_FONTE",
    area: "FONTES",
    entidade: "fonte_monitorada",
    entidadeId: id,
  });
  revalidatePath("/admin/fontes");
}
