import { query } from "@/db/pool";

export interface EntradaAuditoria {
  autorId?: string | null;
  papel?: string | null;
  acao: string;
  area?: string | null;
  entidade?: string | null;
  entidadeId?: string | null;
  valorAnterior?: unknown;
  valorNovo?: unknown;
  negada?: boolean;
}

/**
 * Registra uma entrada de auditoria (somente inserção).
 * NUNCA passar valor de segredo em valorAnterior/valorNovo — só nomes de chave.
 * Best-effort: falha de auditoria não deve derrubar a operação de negócio.
 */
export async function registrarAuditoria(
  entrada: EntradaAuditoria,
): Promise<void> {
  try {
    await query(
      `INSERT INTO auditoria
         (autor_id, papel, acao, area, entidade, entidade_id,
          valor_anterior, valor_novo, negada)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        entrada.autorId ?? null,
        entrada.papel ?? null,
        entrada.acao,
        entrada.area ?? null,
        entrada.entidade ?? null,
        entrada.entidadeId ?? null,
        entrada.valorAnterior != null
          ? JSON.stringify(entrada.valorAnterior)
          : null,
        entrada.valorNovo != null ? JSON.stringify(entrada.valorNovo) : null,
        entrada.negada ?? false,
      ],
    );
  } catch (e) {
    console.error("[auditoria] falha ao registrar:", e);
  }
}
