import { buscarUsuarioPorEmail } from "./usuarios-repo";
import { conferirSenha } from "./senha";
import { criarSessao, marcarAcesso } from "./sessao";

export type ResultadoLogin =
  | { ok: true }
  | { ok: false; motivo: "credenciais" | "suspenso" | "precisa_definir_senha" };

/**
 * Autentica por e-mail + senha. Mensagens de falha genéricas para não revelar
 * se o e-mail existe (evita enumeração de usuários).
 */
export async function autenticar(
  email: string,
  senha: string,
  meta?: { userAgent?: string; ip?: string },
): Promise<ResultadoLogin> {
  const usuario = await buscarUsuarioPorEmail(email);

  if (!usuario) {
    // Compara contra um hash fictício para nivelar o tempo de resposta.
    await conferirSenha(senha, "$2a$12$" + "x".repeat(53)).catch(() => false);
    return { ok: false, motivo: "credenciais" };
  }

  if (usuario.status === "SUSPENSO") {
    return { ok: false, motivo: "suspenso" };
  }

  if (usuario.precisaDefinirSenha || !usuario.senhaHash) {
    return { ok: false, motivo: "precisa_definir_senha" };
  }

  const senhaOk = await conferirSenha(senha, usuario.senhaHash);
  if (!senhaOk) {
    return { ok: false, motivo: "credenciais" };
  }

  await criarSessao(usuario.id, meta);
  await marcarAcesso(usuario.id);
  return { ok: true };
}
