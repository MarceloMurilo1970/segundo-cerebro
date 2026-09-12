import { query, queryOne } from "@/db/pool";

export interface PromptConversao {
  id: string;
  servico: string;
  versao: string;
  conteudo: string;
  ativo: boolean;
  criadoEm: Date;
}

export interface Ata {
  id: string;
  titulo: string | null;
  mdDestino: string;
  transcricaoArquivo: string;
  promptVersao: string | null;
  criadoEm: Date;
}

interface PromptRow {
  id: string;
  servico: string;
  versao: string;
  conteudo: string;
  ativo: boolean;
  criado_em: Date;
}

interface AtaRow {
  id: string;
  titulo: string | null;
  md_destino: string;
  transcricao_arquivo: string;
  prompt_versao: string | null;
  criado_em: Date;
}

// ─── Prompts versionados ────────────────────────────────────────────────────

export async function listarPrompts(servico = "GERACAO_ATA"): Promise<PromptConversao[]> {
  const rows = await query<PromptRow>(
    "SELECT * FROM prompt_conversao WHERE servico = $1 ORDER BY criado_em DESC",
    [servico],
  );
  return rows.map((r) => ({
    id: r.id,
    servico: r.servico,
    versao: r.versao,
    conteudo: r.conteudo,
    ativo: r.ativo,
    criadoEm: r.criado_em,
  }));
}

export async function promptAtivo(
  servico = "GERACAO_ATA",
): Promise<PromptConversao | null> {
  const r = await queryOne<PromptRow>(
    "SELECT * FROM prompt_conversao WHERE servico = $1 AND ativo = TRUE ORDER BY criado_em DESC LIMIT 1",
    [servico],
  );
  return r
    ? {
        id: r.id,
        servico: r.servico,
        versao: r.versao,
        conteudo: r.conteudo,
        ativo: r.ativo,
        criadoEm: r.criado_em,
      }
    : null;
}

export async function salvarPrompt(
  servico: string,
  versao: string,
  conteudo: string,
  ativar: boolean,
): Promise<void> {
  if (ativar) {
    await query(
      "UPDATE prompt_conversao SET ativo = FALSE WHERE servico = $1",
      [servico],
    );
  }
  await query(
    `INSERT INTO prompt_conversao (servico, versao, conteudo, ativo)
       VALUES ($1, $2, $3, $4)
     ON CONFLICT (servico, versao) DO UPDATE
        SET conteudo = EXCLUDED.conteudo, ativo = EXCLUDED.ativo`,
    [servico, versao, conteudo, ativar],
  );
}

// ─── Atas ───────────────────────────────────────────────────────────────────

export async function listarAtas(): Promise<Ata[]> {
  const rows = await query<AtaRow>(
    "SELECT * FROM ata ORDER BY criado_em DESC",
  );
  return rows.map((r) => ({
    id: r.id,
    titulo: r.titulo,
    mdDestino: r.md_destino,
    transcricaoArquivo: r.transcricao_arquivo,
    promptVersao: r.prompt_versao,
    criadoEm: r.criado_em,
  }));
}

export async function buscarAta(id: string): Promise<Ata | null> {
  const r = await queryOne<AtaRow>("SELECT * FROM ata WHERE id = $1", [id]);
  return r
    ? {
        id: r.id,
        titulo: r.titulo,
        mdDestino: r.md_destino,
        transcricaoArquivo: r.transcricao_arquivo,
        promptVersao: r.prompt_versao,
        criadoEm: r.criado_em,
      }
    : null;
}

export async function criarAta(dados: {
  titulo: string | null;
  mdDestino: string;
  transcricaoArquivo: string;
  promptVersao: string | null;
}): Promise<Ata> {
  const r = await queryOne<AtaRow>(
    `INSERT INTO ata (titulo, md_destino, transcricao_arquivo, prompt_versao)
       VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [dados.titulo, dados.mdDestino, dados.transcricaoArquivo, dados.promptVersao],
  );
  if (!r) throw new Error("Falha ao criar ata.");
  return {
    id: r.id,
    titulo: r.titulo,
    mdDestino: r.md_destino,
    transcricaoArquivo: r.transcricao_arquivo,
    promptVersao: r.prompt_versao,
    criadoEm: r.criado_em,
  };
}
