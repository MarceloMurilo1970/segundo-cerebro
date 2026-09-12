import { query, queryOne } from "@/db/pool";

export interface Fonte {
  id: string;
  nome: string;
  caminhoOrigem: string;
  subpastaEspelho: string;
  deltaToken: string | null;
  ativa: boolean;
  ultimoErro: string | null;
  ultimaSyncEm: Date | null;
  criadoEm: Date;
}

interface Row {
  id: string;
  nome: string;
  caminho_origem: string;
  subpasta_espelho: string;
  delta_token: string | null;
  ativa: boolean;
  ultimo_erro: string | null;
  ultima_sync_em: Date | null;
  criado_em: Date;
}

function map(r: Row): Fonte {
  return {
    id: r.id,
    nome: r.nome,
    caminhoOrigem: r.caminho_origem,
    subpastaEspelho: r.subpasta_espelho,
    deltaToken: r.delta_token,
    ativa: r.ativa,
    ultimoErro: r.ultimo_erro,
    ultimaSyncEm: r.ultima_sync_em,
    criadoEm: r.criado_em,
  };
}

export async function listarFontes(): Promise<Fonte[]> {
  const rows = await query<Row>(
    "SELECT * FROM fonte_monitorada ORDER BY criado_em ASC",
  );
  return rows.map(map);
}

export async function buscarFonte(id: string): Promise<Fonte | null> {
  const r = await queryOne<Row>("SELECT * FROM fonte_monitorada WHERE id = $1", [
    id,
  ]);
  return r ? map(r) : null;
}

/** Normaliza um nome de fonte em um slug seguro para subpasta de espelho. */
export function slugSubpasta(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 150);
}

export async function criarFonte(
  nome: string,
  caminhoOrigem: string,
): Promise<Fonte> {
  const subpasta = slugSubpasta(nome) || `fonte-${Date.now()}`;
  const r = await queryOne<Row>(
    `INSERT INTO fonte_monitorada (nome, caminho_origem, subpasta_espelho)
       VALUES ($1, $2, $3)
     RETURNING *`,
    [nome, caminhoOrigem, subpasta],
  );
  if (!r) throw new Error("Falha ao criar fonte.");
  return map(r);
}

export async function atualizarFonte(
  id: string,
  dados: { nome?: string; caminhoOrigem?: string; ativa?: boolean },
): Promise<void> {
  await query(
    `UPDATE fonte_monitorada
        SET nome = COALESCE($2, nome),
            caminho_origem = COALESCE($3, caminho_origem),
            ativa = COALESCE($4, ativa)
      WHERE id = $1`,
    [id, dados.nome ?? null, dados.caminhoOrigem ?? null, dados.ativa ?? null],
  );
}

export async function removerFonte(id: string): Promise<void> {
  await query("DELETE FROM fonte_monitorada WHERE id = $1", [id]);
}

export async function salvarDeltaToken(
  id: string,
  token: string | null,
): Promise<void> {
  await query(
    "UPDATE fonte_monitorada SET delta_token = $2, ultima_sync_em = NOW(), ultimo_erro = NULL WHERE id = $1",
    [id, token],
  );
}

export async function registrarErroFonte(
  id: string,
  erro: string,
): Promise<void> {
  await query(
    "UPDATE fonte_monitorada SET ultimo_erro = $2, ultima_sync_em = NOW() WHERE id = $1",
    [id, erro.slice(0, 1000)],
  );
}

// ─── base_config (raiz OneDrive) ────────────────────────────────────────────

export async function getRaiz(): Promise<string | null> {
  const r = await queryOne<{ raiz_onedrive: string }>(
    "SELECT raiz_onedrive FROM base_config WHERE id = 1",
  );
  return r?.raiz_onedrive ?? null;
}

export async function setRaiz(raiz: string, adminId: string): Promise<void> {
  await query(
    `INSERT INTO base_config (id, raiz_onedrive, atualizado_por, atualizado_em)
       VALUES (1, $1, $2, NOW())
     ON CONFLICT (id) DO UPDATE
        SET raiz_onedrive = EXCLUDED.raiz_onedrive,
            atualizado_por = EXCLUDED.atualizado_por,
            atualizado_em = NOW()`,
    [raiz, adminId],
  );
}
