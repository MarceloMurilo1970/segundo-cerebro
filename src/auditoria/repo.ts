import { query } from "@/db/pool";

export interface EntradaAuditoriaView {
  id: string;
  autorEmail: string | null;
  papel: string | null;
  acao: string;
  area: string | null;
  entidade: string | null;
  entidadeId: string | null;
  valorAnterior: unknown;
  valorNovo: unknown;
  negada: boolean;
  criadoEm: Date;
}

interface Row {
  id: string;
  autor_email: string | null;
  papel: string | null;
  acao: string;
  area: string | null;
  entidade: string | null;
  entidade_id: string | null;
  valor_anterior: unknown;
  valor_novo: unknown;
  negada: boolean;
  criado_em: Date;
}

export async function listarAuditoria(limite = 200): Promise<EntradaAuditoriaView[]> {
  const rows = await query<Row>(
    `SELECT a.id, u.email AS autor_email, a.papel, a.acao, a.area,
            a.entidade, a.entidade_id, a.valor_anterior, a.valor_novo,
            a.negada, a.criado_em
       FROM auditoria a
       LEFT JOIN usuario u ON u.id = a.autor_id
      ORDER BY a.criado_em DESC
      LIMIT $1`,
    [limite],
  );
  return rows.map((r) => ({
    id: r.id,
    autorEmail: r.autor_email,
    papel: r.papel,
    acao: r.acao,
    area: r.area,
    entidade: r.entidade,
    entidadeId: r.entidade_id,
    valorAnterior: r.valor_anterior,
    valorNovo: r.valor_novo,
    negada: r.negada,
    criadoEm: r.criado_em,
  }));
}
