import { cookies } from "next/headers";
import { query, queryOne } from "@/db/pool";
import { garantirBanco } from "@/db/migrate";
import { gerarToken, hashToken } from "./token";
import { buscarUsuarioComPapeis, registrarAcesso } from "./usuarios-repo";
import type { UsuarioComPapeis } from "./tipos";

export const COOKIE_SESSAO = "sc_sessao";
const DURACAO_DIAS = 30;
const RENOVA_APOS_MS = 60 * 60 * 1000; // renova ultimo_uso a cada 1h de uso

export interface Sessao {
  id: string;
  usuario: UsuarioComPapeis;
}

export interface CookieSessao {
  nome: string;
  valor: string;
  expiraEm: Date;
  opcoes: {
    httpOnly: true;
    secure: boolean;
    sameSite: "lax";
    path: "/";
  };
}

/**
 * Persiste uma nova sessão no banco (só o SHA-256 do token) e devolve os dados
 * do cookie a ser setado. NÃO seta o cookie — quem chama decide onde
 * (cookies() em páginas, ou no NextResponse numa route handler).
 *
 * Importante: `secure` é derivado do protocolo efetivo (via X-Forwarded-Proto
 * atrás do Traefik) OU de NODE_ENV=production. Assim o cookie funciona tanto em
 * HTTPS de produção quanto em HTTP local, sem ser descartado pelo navegador.
 */
export async function novaSessao(
  usuarioId: string,
  meta?: { userAgent?: string; ip?: string; secure?: boolean },
): Promise<CookieSessao> {
  const token = gerarToken();
  const tokenHash = hashToken(token);
  const expiraEm = new Date(Date.now() + DURACAO_DIAS * 24 * 60 * 60 * 1000);

  await query(
    `INSERT INTO sessao (usuario_id, token_hash, expira_em, user_agent, ip)
       VALUES ($1, $2, $3, $4, $5)`,
    [usuarioId, tokenHash, expiraEm, meta?.userAgent ?? null, meta?.ip ?? null],
  );

  const secure = meta?.secure ?? process.env.NODE_ENV === "production";
  return {
    nome: COOKIE_SESSAO,
    valor: token,
    expiraEm,
    opcoes: { httpOnly: true, secure, sameSite: "lax", path: "/" },
  };
}

/**
 * Cria uma sessão e seta o cookie via cookies() (para uso em contextos que
 * suportam escrita de cookie, como route handlers/páginas com resposta).
 */
export async function criarSessao(
  usuarioId: string,
  meta?: { userAgent?: string; ip?: string; secure?: boolean },
): Promise<void> {
  const c = await novaSessao(usuarioId, meta);
  const jar = await cookies();
  jar.set(c.nome, c.valor, { ...c.opcoes, expires: c.expiraEm });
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
  const token = jar.get(COOKIE_SESSAO)?.value;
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
  const token = jar.get(COOKIE_SESSAO)?.value;
  if (token) {
    await query("DELETE FROM sessao WHERE token_hash = $1", [hashToken(token)]);
    jar.delete(COOKIE_SESSAO);
  }
}

/** Marca último acesso do usuário (chamar após login). */
export async function marcarAcesso(usuarioId: string): Promise<void> {
  await registrarAcesso(usuarioId);
}
