import { cookies } from "next/headers";
import { query, queryOne } from "@/db/pool";
import { garantirBanco } from "@/db/migrate";
import { gerarToken, hashToken } from "./token";
import { buscarUsuarioComPapeis, registrarAcesso } from "./usuarios-repo";
import type { UsuarioComPapeis } from "./tipos";

const COOKIE = "sc_sessao";
const DURACAO_DIAS = 30;
const RENOVA_APOS_MS = 60 * 60 * 1000; // renova ultimo_uso a cada 1h de uso

export interface Sessao {
  id: string;
  usuario: UsuarioComPapeis;
}

/**
 * Cria uma sessão: gera token em claro (vai só pro cookie), persiste apenas o
 * SHA-256. Renovação silenciosa move a expiração adiante a cada uso.
 */
export async function criarSessao(
  usuarioId: string,
  meta?: { userAgent?: string; ip?: string },
): Promise<void> {
  const token = gerarToken();
  const tokenHash = hashToken(token);
  const expiraEm = new Date(Date.now() + DURACAO_DIAS * 24 * 60 * 60 * 1000);

  await query(
    `INSERT INTO sessao (usuario_id, token_hash, expira_em, user_agent, ip)
       VALUES ($1, $2, $3, $4, $5)`,
    [usuarioId, tokenHash, expiraEm, meta?.userAgent ?? null, meta?.ip ?? null],
  );

  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiraEm,
  });
}

interface SessaoRow {
  id: string;
  usuario_id: string;
  expira_em: Date;
  ultimo_uso_em: Date;
}

/**
 * Lê a sessão atual do cookie, valida contra o banco e devolve usuário+papéis.
 * Renova silenciosamente a expiração e o ultimo_uso quando aplicável.
 */
export async function getSessaoAtual(): Promise<Sessao | null> {
  await garantirBanco();

  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;

  const tokenHash = hashToken(token);
  const row = await queryOne<SessaoRow>(
    `SELECT id, usuario_id, expira_em, ultimo_uso_em
       FROM sessao
      WHERE token_hash = $1`,
    [tokenHash],
  );
  if (!row) return null;

  if (row.expira_em.getTime() < Date.now()) {
    await query("DELETE FROM sessao WHERE id = $1", [row.id]);
    return null;
  }

  const usuario = await buscarUsuarioComPapeis(row.usuario_id);
  if (!usuario || usuario.status === "SUSPENSO") {
    await query("DELETE FROM sessao WHERE id = $1", [row.id]);
    return null;
  }

  // Renovação silenciosa (evita escrever no banco a cada request).
  if (Date.now() - row.ultimo_uso_em.getTime() > RENOVA_APOS_MS) {
    const novaExpira = new Date(
      Date.now() + DURACAO_DIAS * 24 * 60 * 60 * 1000,
    );
    await query(
      "UPDATE sessao SET ultimo_uso_em = NOW(), expira_em = $2 WHERE id = $1",
      [row.id, novaExpira],
    );
  }

  return { id: row.id, usuario };
}

/** Encerra a sessão atual (remove do banco e apaga o cookie). */
export async function destruirSessao(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    await query("DELETE FROM sessao WHERE token_hash = $1", [hashToken(token)]);
    jar.delete(COOKIE);
  }
}

/** Marca último acesso do usuário (chamar após login). */
export async function marcarAcesso(usuarioId: string): Promise<void> {
  await registrarAcesso(usuarioId);
}
