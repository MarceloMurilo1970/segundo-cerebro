import { query, queryOne } from "@/db/pool";

export type StatusItem = "FILA" | "OK" | "ERRO";
export type MetodoConversao = "copia" | "markitdown" | "ocr";

export interface ItemIngestao {
  id: string;
  fonteId: string;
  arquivoOrigem: string;
  hashOrigem: string;
  mdDestino: string | null;
  versao: number;
  metodo: MetodoConversao | null;
  status: StatusItem;
  erro: string | null;
  atualizadoEm: Date;
}

interface Row {
  id: string;
  fonte_id: string;
  arquivo_origem: string;
  hash_origem: string;
  md_destino: string | null;
  versao: number;
  metodo: MetodoConversao | null;
  status: StatusItem;
  erro: string | null;
  atualizado_em: Date;
}

function map(r: Row): ItemIngestao {
  return {
    id: r.id,
    fonteId: r.fonte_id,
    arquivoOrigem: r.arquivo_origem,
    hashOrigem: r.hash_origem,
    mdDestino: r.md_destino,
    versao: r.versao,
    metodo: r.metodo,
    status: r.status,
    erro: r.erro,
    atualizadoEm: r.atualizado_em,
  };
}

/** Item existente para um arquivo de origem numa fonte (dedupe). */
export async function buscarItem(
  fonteId: string,
  arquivoOrigem: string,
): Promise<ItemIngestao | null> {
  const r = await queryOne<Row>(
    "SELECT * FROM item_ingestao WHERE fonte_id = $1 AND arquivo_origem = $2",
    [fonteId, arquivoOrigem],
  );
  return r ? map(r) : null;
}

export async function listarItensDaFonte(
  fonteId: string,
): Promise<ItemIngestao[]> {
  const rows = await query<Row>(
    "SELECT * FROM item_ingestao WHERE fonte_id = $1 ORDER BY atualizado_em DESC",
    [fonteId],
  );
  return rows.map(map);
}

/**
 * Registra ou atualiza um item. Se o hash mudou, incrementa a versão
 * (versionamento). Retorna o item resultante.
 */
export async function upsertItem(dados: {
  fonteId: string;
  arquivoOrigem: string;
  hashOrigem: string;
  mdDestino: string | null;
  metodo: MetodoConversao | null;
  status: StatusItem;
  erro?: string | null;
}): Promise<ItemIngestao> {
  const existente = await buscarItem(dados.fonteId, dados.arquivoOrigem);
  const versao =
    existente && existente.hashOrigem !== dados.hashOrigem
      ? existente.versao + 1
      : (existente?.versao ?? 1);

  const r = await queryOne<Row>(
    `INSERT INTO item_ingestao
        (fonte_id, arquivo_origem, hash_origem, md_destino, versao, metodo, status, erro, atualizado_em)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
     ON CONFLICT (fonte_id, arquivo_origem) DO UPDATE
        SET hash_origem = EXCLUDED.hash_origem,
            md_destino = EXCLUDED.md_destino,
            versao = EXCLUDED.versao,
            metodo = EXCLUDED.metodo,
            status = EXCLUDED.status,
            erro = EXCLUDED.erro,
            atualizado_em = NOW()
     RETURNING *`,
    [
      dados.fonteId,
      dados.arquivoOrigem,
      dados.hashOrigem,
      dados.mdDestino,
      versao,
      dados.metodo,
      dados.status,
      dados.erro ?? null,
    ],
  );
  if (!r) throw new Error("Falha ao registrar item de ingestão.");
  return map(r);
}
