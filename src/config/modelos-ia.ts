import { query, queryOne } from "@/db/pool";

/** Serviços de IA registrados. Os do domínio nascem sem fornecedor/modelo. */
export type ServicoIA =
  | "CONVERSACAO"
  | "EXTRACAO"
  | "TRADUCAO"
  | "GERACAO_ATA"
  | "OCR";

export interface ConfigModeloIA {
  servico: ServicoIA;
  fornecedor: string | null;
  modelo: string | null;
  versaoPrompt: string | null;
  tetoCusto: number | null;
  tetoAtivo: boolean;
  atualizadoEm: Date;
}

interface Row {
  servico: ServicoIA;
  fornecedor: string | null;
  modelo: string | null;
  versao_prompt: string | null;
  teto_custo: string | null;
  teto_ativo: boolean;
  atualizado_em: Date;
}

function map(r: Row): ConfigModeloIA {
  return {
    servico: r.servico,
    fornecedor: r.fornecedor,
    modelo: r.modelo,
    versaoPrompt: r.versao_prompt,
    tetoCusto: r.teto_custo != null ? Number(r.teto_custo) : null,
    tetoAtivo: r.teto_ativo,
    atualizadoEm: r.atualizado_em,
  };
}

export async function listarModelosIA(): Promise<ConfigModeloIA[]> {
  const rows = await query<Row>(
    "SELECT * FROM config_modelo_ia ORDER BY servico::text",
  );
  return rows.map(map);
}

export async function buscarModeloIA(
  servico: ServicoIA,
): Promise<ConfigModeloIA | null> {
  const row = await queryOne<Row>(
    "SELECT * FROM config_modelo_ia WHERE servico = $1",
    [servico],
  );
  return row ? map(row) : null;
}

/** True se o serviço está pronto para operar (fornecedor + modelo definidos). */
export async function iaConfigurada(servico: ServicoIA): Promise<boolean> {
  const m = await buscarModeloIA(servico);
  return Boolean(m?.fornecedor && m?.modelo);
}

export async function salvarModeloIA(
  servico: ServicoIA,
  dados: {
    fornecedor: string | null;
    modelo: string | null;
    versaoPrompt?: string | null;
  },
  adminId: string,
): Promise<void> {
  await query(
    `INSERT INTO config_modelo_ia
        (servico, fornecedor, modelo, versao_prompt, atualizado_por, atualizado_em)
     VALUES ($1, $2, $3, $4, $5, NOW())
     ON CONFLICT (servico) DO UPDATE
        SET fornecedor = EXCLUDED.fornecedor,
            modelo = EXCLUDED.modelo,
            versao_prompt = EXCLUDED.versao_prompt,
            atualizado_por = EXCLUDED.atualizado_por,
            atualizado_em = NOW()`,
    [
      servico,
      dados.fornecedor || null,
      dados.modelo || null,
      dados.versaoPrompt ?? null,
      adminId,
    ],
  );
}
