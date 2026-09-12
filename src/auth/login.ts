import { buscarUsuarioPorEmail } from "./usuarios-repo";
import { conferirSenha } from "./senha";

export type ResultadoLogin =
  | { ok: true; usuarioId: string }
  | { ok: false; motivo: "credenciais" | "suspenso" | "precisa_definir_senha" };

/**
 * Verifica e-mail + senha. NÃO cria sessão nem seta cookie — devolve o usuarioId
 * em caso de sucesso, para que quem chama crie a sessão no contexto certo
 * (route handler, garantindo que o Set-Cookie acompanhe o redirect).
 *
 * Mensagens de falha genéricas para não revelar se o e-mail existe.
 */
export async function verificarCredenciais(
  email: string,
  senha: string,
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

  return { ok: true, usuarioId: usuario.id };
}
