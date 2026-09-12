import { query, queryOne, withTransaction } from "@/db/pool";
import type {
  Papel,
  StatusUsuario,
  Usuario,
  UsuarioComPapeis,
} from "./tipos";

interface UsuarioRow {
  id: string;
  email: string;
  nome: string;
  senha_hash: string | null;
  precisa_definir_senha: boolean;
  status: string;
  criado_em: Date;
  ultimo_acesso_em: Date | null;
}

function mapUsuario(row: UsuarioRow): Usuario {
  return {
    id: row.id,
    email: row.email,
    nome: row.nome,
    precisaDefinirSenha: row.precisa_definir_senha,
    status: row.status as StatusUsuario,
    criadoEm: row.criado_em,
    ultimoAcessoEm: row.ultimo_acesso_em,
  };
}

export async function buscarUsuarioPorEmail(
  email: string,
): Promise<(Usuario & { senhaHash: string | null }) | null> {
  const row = await queryOne<UsuarioRow>(
    "SELECT * FROM usuario WHERE lower(email) = lower($1)",
    [email],
  );
  if (!row) return null;
  return { ...mapUsuario(row), senhaHash: row.senha_hash };
}

export async function buscarUsuarioPorId(
  id: string,
): Promise<Usuario | null> {
  const row = await queryOne<UsuarioRow>("SELECT * FROM usuario WHERE id = $1", [
    id,
  ]);
  return row ? mapUsuario(row) : null;
}

export async function papeisDoUsuario(usuarioId: string): Promise<Papel[]> {
  const rows = await query<{ papel: Papel }>(
    "SELECT papel FROM usuario_papel WHERE usuario_id = $1",
    [usuarioId],
  );
  return rows.map((r) => r.papel);
}

export async function buscarUsuarioComPapeis(
  id: string,
): Promise<UsuarioComPapeis | null> {
  const u = await buscarUsuarioPorId(id);
  if (!u) return null;
  const papeis = await papeisDoUsuario(id);
  return { ...u, papeis };
}

export async function listarUsuarios(): Promise<UsuarioComPapeis[]> {
  const rows = await query<UsuarioRow & { papeis: Papel[] | null }>(
    // Cast para text[] — o driver pg não parseia arrays de enum custom
    // (usuario_papel_tipo[]) e devolveria a string bruta "{ADM_MASTER}".
    `SELECT u.*, array_remove(array_agg(up.papel::text), NULL)::text[] AS papeis
       FROM usuario u
       LEFT JOIN usuario_papel up ON up.usuario_id = u.id
      GROUP BY u.id
      ORDER BY u.criado_em ASC`,
  );
  return rows.map((r) => ({ ...mapUsuario(r), papeis: r.papeis ?? [] }));
}

export async function criarUsuario(
  email: string,
  nome: string,
): Promise<Usuario> {
  const row = await queryOne<UsuarioRow>(
    `INSERT INTO usuario (email, nome, precisa_definir_senha)
       VALUES ($1, $2, TRUE)
     RETURNING *`,
    [email, nome],
  );
  if (!row) throw new Error("Falha ao criar usuário.");
  return mapUsuario(row);
}

export async function definirSenhaUsuario(
  usuarioId: string,
  senhaHash: string,
): Promise<void> {
  await query(
    `UPDATE usuario
        SET senha_hash = $2, precisa_definir_senha = FALSE
      WHERE id = $1`,
    [usuarioId, senhaHash],
  );
}

export async function registrarAcesso(usuarioId: string): Promise<void> {
  await query("UPDATE usuario SET ultimo_acesso_em = NOW() WHERE id = $1", [
    usuarioId,
  ]);
}

export async function definirStatusUsuario(
  usuarioId: string,
  status: StatusUsuario,
): Promise<void> {
  await query("UPDATE usuario SET status = $2 WHERE id = $1", [
    usuarioId,
    status,
  ]);
}

export async function concederPapel(
  usuarioId: string,
  papel: Papel,
  concedidoPor: string,
): Promise<void> {
  await query(
    `INSERT INTO usuario_papel (usuario_id, papel, concedido_por)
       VALUES ($1, $2, $3)
     ON CONFLICT DO NOTHING`,
    [usuarioId, papel, concedidoPor],
  );
}

export async function revogarPapel(
  usuarioId: string,
  papel: Papel,
): Promise<void> {
  await withTransaction(async (client) => {
    await client.query(
      "DELETE FROM usuario_papel WHERE usuario_id = $1 AND papel = $2",
      [usuarioId, papel],
    );
  });
}
