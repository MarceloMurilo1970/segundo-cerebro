import { query, queryOne } from "@/db/pool";
import { gerarToken, hashToken } from "./token";

export type TipoTokenSenha = "DEFINICAO" | "RECUPERACAO";

const VALIDADE_HORAS: Record<TipoTokenSenha, number> = {
  DEFINICAO: 72, // convite / 1º acesso
  RECUPERACAO: 2,
};

/**
 * Cria um token de uso único e retorna o token EM CLARO (para montar o link do
 * e-mail). No banco vai só o hash. Invalida tokens anteriores do mesmo tipo.
 */
export async function criarTokenSenha(
  usuarioId: string,
  tipo: TipoTokenSenha,
): Promise<string> {
  await query(
    "DELETE FROM token_senha WHERE usuario_id = $1 AND tipo = $2 AND usado_em IS NULL",
    [usuarioId, tipo],
  );

  const token = gerarToken();
  const expiraEm = new Date(
    Date.now() + VALIDADE_HORAS[tipo] * 60 * 60 * 1000,
  );
  await query(
    `INSERT INTO token_senha (usuario_id, token_hash, tipo, expira_em)
       VALUES ($1, $2, $3, $4)`,
    [usuarioId, hashToken(token), tipo, expiraEm],
  );
  return token;
}

interface TokenRow {
  id: string;
  usuario_id: string;
  tipo: TipoTokenSenha;
  expira_em: Date;
  usado_em: Date | null;
}

/** Valida um token (não usado, não expirado) e retorna o usuário-alvo. */
export async function validarTokenSenha(
  token: string,
): Promise<{ tokenId: string; usuarioId: string; tipo: TipoTokenSenha } | null> {
  const row = await queryOne<TokenRow>(
    "SELECT * FROM token_senha WHERE token_hash = $1",
    [hashToken(token)],
  );
  if (!row) return null;
  if (row.usado_em) return null;
  if (row.expira_em.getTime() < Date.now()) return null;
  return { tokenId: row.id, usuarioId: row.usuario_id, tipo: row.tipo };
}

export async function marcarTokenUsado(tokenId: string): Promise<void> {
  await query("UPDATE token_senha SET usado_em = NOW() WHERE id = $1", [
    tokenId,
  ]);
}
