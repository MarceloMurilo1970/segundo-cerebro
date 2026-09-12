import { Pool, type PoolClient, type QueryResultRow } from "pg";

/**
 * Pool criado preguiçosamente (na 1ª chamada), não no import — para que o build
 * não exija DATABASE_URL e para não abrir conexões antes da hora.
 */
let poolSingleton: Pool | null = null;

export function getPool(): Pool {
  if (poolSingleton) return poolSingleton;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL não definida. Configure no .env (ver .env.example).",
    );
  }

  // SSL: ativado por DATABASE_SSL=true OU por sslmode=... na URL.
  // Muitos Postgres gerenciados usam cadeia de certificados autoassinada; nesses
  // casos desabilitamos a verificação estrita (rejectUnauthorized:false).
  const urlPedeSsl = /[?&]sslmode=(require|prefer|verify|allow)/.test(
    connectionString,
  );
  const usarSsl = process.env.DATABASE_SSL === "true" || urlPedeSsl;

  // Remove sslmode da string para não conflitar com o objeto ssl abaixo:
  // deixamos o controle de SSL para a opção `ssl` explícita.
  const connSemSslMode = connectionString.replace(/([?&])sslmode=[^&]*/g, "$1")
    .replace(/[?&]$/, "");

  poolSingleton = new Pool({
    connectionString: usarSsl ? connSemSslMode : connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ssl: usarSsl ? { rejectUnauthorized: false } : undefined,
  });

  poolSingleton.on("error", (err) => {
    // Erro em cliente ocioso não deve derrubar o processo.
    console.error("[db] erro inesperado em cliente ocioso:", err.message);
  });

  return poolSingleton;
}

/** Executa uma query parametrizada e retorna as linhas tipadas. */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: readonly unknown[],
): Promise<T[]> {
  const pool = getPool();
  const res = await pool.query<T>(text, params as unknown[] | undefined);
  return res.rows;
}

/** Retorna a primeira linha, ou null. */
export async function queryOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: readonly unknown[],
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

/** Executa uma função dentro de uma transação, com commit/rollback automáticos. */
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
