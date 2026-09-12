import { query } from "@/db/pool";

/**
 * Chaves de credencial conhecidas. Banco → env (fallback/bootstrap).
 * Segredos nunca são expostos em claro pela API/UI.
 */
export const CHAVES_CREDENCIAL = [
  // IA (dialeto OpenAI-compatible)
  "AI_BASE_URL",
  "AI_API_KEY",
  "AI_MODEL",
  // Google OAuth (login opcional)
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  // SMTP (e-mail)
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_SECURE",
  "SMTP_USER",
  "SMTP_PASS",
  "SMTP_FROM_EMAIL",
  "SMTP_FROM_NAME",
  // Microsoft Graph (ingestão OneDrive) — domínio Segundo Cérebro
  "GRAPH_TENANT_ID",
  "GRAPH_CLIENT_ID",
  "GRAPH_CLIENT_SECRET",
  "GRAPH_DRIVE_ID",
] as const;

export type ChaveCredencial = (typeof CHAVES_CREDENCIAL)[number];

/** Chaves cujo valor NUNCA é devolvido em claro (só "definido: sim/não"). */
export const CHAVES_SECRETAS = new Set<string>([
  "AI_API_KEY",
  "GOOGLE_CLIENT_SECRET",
  "SMTP_PASS",
  "GRAPH_CLIENT_SECRET",
]);

const CACHE_MS = 15_000;
let cache: { valores: Map<string, string>; em: number } | null = null;

async function carregar(): Promise<Map<string, string>> {
  const agora = Date.now();
  if (cache && agora - cache.em < CACHE_MS) return cache.valores;

  const valores = new Map<string, string>();
  try {
    const rows = await query<{ chave: string; valor: string | null }>(
      "SELECT chave, valor FROM config_credencial",
    );
    for (const r of rows) if (r.valor) valores.set(r.chave, r.valor);
  } catch {
    // Tabela pode não existir ainda (bootstrap): segue só com env.
  }
  cache = { valores, em: agora };
  return valores;
}

/** Resolve uma credencial: banco primeiro, env como fallback. */
export async function credencial(
  chave: ChaveCredencial,
): Promise<string | undefined> {
  const doBanco = (await carregar()).get(chave);
  return doBanco || process.env[chave] || undefined;
}

/** Grava/atualiza uma credencial e invalida o cache. */
export async function salvarCredencial(
  chave: ChaveCredencial,
  valor: string,
  adminId: string,
): Promise<void> {
  await query(
    `INSERT INTO config_credencial (chave, valor, atualizado_por, atualizado_em)
       VALUES ($1, $2, $3, NOW())
     ON CONFLICT (chave) DO UPDATE
        SET valor = EXCLUDED.valor,
            atualizado_por = EXCLUDED.atualizado_por,
            atualizado_em = NOW()`,
    [chave, valor, adminId],
  );
  cache = null;
}

export interface EstadoCredencial {
  chave: ChaveCredencial;
  secreta: boolean;
  definido: boolean;
  valor?: string; // presente apenas para não-segredos
}

/**
 * Estado para a UI: valor em claro só para não-segredos; segredo vira
 * apenas "definido: sim/não". Nunca devolve valor de segredo.
 */
export async function estadoCredenciais(): Promise<EstadoCredencial[]> {
  const valores = await carregar();
  return CHAVES_CREDENCIAL.map((chave) => {
    const doBanco = valores.get(chave);
    const definido = Boolean(doBanco || process.env[chave]);
    const secreta = CHAVES_SECRETAS.has(chave);
    return secreta
      ? { chave, secreta, definido }
      : {
          chave,
          secreta,
          definido,
          valor: doBanco ?? process.env[chave] ?? "",
        };
  });
}

/** Invalida o cache manualmente (útil após escrita em lote). */
export function invalidarCacheCredenciais(): void {
  cache = null;
}
