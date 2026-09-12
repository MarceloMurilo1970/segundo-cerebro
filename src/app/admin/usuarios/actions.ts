"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirPermissaoApi } from "@/auth/guard";
import {
  criarUsuario,
  buscarUsuarioPorEmail,
  buscarUsuarioComPapeis,
  concederPapel,
  revogarPapel,
  definirStatusUsuario,
} from "@/auth/usuarios-repo";
import { criarTokenSenha } from "@/auth/tokens-senha";
import { enviarConvite } from "@/email/mensagens";
import { registrarAuditoria } from "@/auditoria/registro";
import { ADM_MASTER_EMAIL, type Papel } from "@/auth/tipos";

export type EstadoForm = { erro?: string; ok?: string; link?: string };

const emailSchema = z.string().trim().email("E-mail inválido.").max(254);
const nomeSchema = z.string().trim().min(2, "Nome muito curto.").max(200);

function appUrl(): string {
  return process.env.APP_URL ?? "http://localhost:3000";
}

/** Cria usuário, gera link de definição de senha e envia convite. */
export async function criarUsuarioAction(
  _prev: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  const sessao = await exigirPermissaoApi("USUARIOS", "C");

  const emailR = emailSchema.safeParse(formData.get("email"));
  const nomeR = nomeSchema.safeParse(formData.get("nome"));
  if (!emailR.success) return { erro: emailR.error.issues[0]?.message };
  if (!nomeR.success) return { erro: nomeR.error.issues[0]?.message };

  const email = emailR.data;
  const nome = nomeR.data;

  if (await buscarUsuarioPorEmail(email)) {
    return { erro: "Já existe um usuário com esse e-mail." };
  }

  const novo = await criarUsuario(email, nome);
  const token = await criarTokenSenha(novo.id, "DEFINICAO");
  await enviarConvite(email, nome, token);

  await registrarAuditoria({
    autorId: sessao.usuario.id,
    papel: sessao.usuario.papeis.join(","),
    acao: "CRIAR_USUARIO",
    area: "USUARIOS",
    entidade: "usuario",
    entidadeId: novo.id,
    valorNovo: { email, nome },
  });

  const link = `${appUrl()}/definir-senha?token=${encodeURIComponent(token)}`;
  revalidatePath("/admin/usuarios");
  return {
    ok: `Usuário ${email} criado. Convite enviado (ou disponível no link abaixo).`,
    link,
  };
}

const PAPEIS_VALIDOS: Papel[] = ["ADM", "USUARIO"];

/** Concede ou revoga um papel. ADM_MASTER não é atribuível pela UI. */
export async function alterarPapelAction(formData: FormData): Promise<void> {
  const sessao = await exigirPermissaoApi("USUARIOS", "A");

  const usuarioId = String(formData.get("usuarioId") ?? "");
  const papel = String(formData.get("papel") ?? "") as Papel;
  const operacao = String(formData.get("operacao") ?? "");

  if (!PAPEIS_VALIDOS.includes(papel)) return;

  const alvo = await buscarUsuarioComPapeis(usuarioId);
  if (!alvo) return;

  // Protege o ADM Master fixo: não permitir mexer nos papéis dele pela UI.
  if (alvo.email === ADM_MASTER_EMAIL) return;

  if (operacao === "conceder") {
    await concederPapel(usuarioId, papel, sessao.usuario.id);
    await registrarAuditoria({
      autorId: sessao.usuario.id,
      papel: sessao.usuario.papeis.join(","),
      acao: "CONCEDER_PAPEL",
      area: "USUARIOS",
      entidade: "usuario",
      entidadeId: usuarioId,
      valorNovo: { papel },
    });
  } else if (operacao === "revogar") {
    await revogarPapel(usuarioId, papel);
    await registrarAuditoria({
      autorId: sessao.usuario.id,
      papel: sessao.usuario.papeis.join(","),
      acao: "REVOGAR_PAPEL",
      area: "USUARIOS",
      entidade: "usuario",
      entidadeId: usuarioId,
      valorAnterior: { papel },
    });
  }
  revalidatePath("/admin/usuarios");
}

/** Suspende ou reativa uma conta. */
export async function alterarStatusAction(formData: FormData): Promise<void> {
  const sessao = await exigirPermissaoApi("USUARIOS", "A");

  const usuarioId = String(formData.get("usuarioId") ?? "");
  const novoStatus = String(formData.get("status") ?? "");
  if (novoStatus !== "ATIVO" && novoStatus !== "SUSPENSO") return;

  const alvo = await buscarUsuarioComPapeis(usuarioId);
  if (!alvo) return;
  // Nunca suspender o ADM Master fixo.
  if (alvo.email === ADM_MASTER_EMAIL) return;

  await definirStatusUsuario(usuarioId, novoStatus);
  await registrarAuditoria({
    autorId: sessao.usuario.id,
    papel: sessao.usuario.papeis.join(","),
    acao: "ALTERAR_STATUS_USUARIO",
    area: "USUARIOS",
    entidade: "usuario",
    entidadeId: usuarioId,
    valorAnterior: { status: alvo.status },
    valorNovo: { status: novoStatus },
  });
  revalidatePath("/admin/usuarios");
}
