import { readdir, readFile, access } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { getPool } from "./pool";

/**
 * Localiza a pasta de migrations. Em dev/tsx é ao lado deste arquivo; no build
 * standalone o bundler não copia os .sql, então copiamos para caminhos
 * previsíveis (ver Dockerfile) e tentamos vários candidatos.
 */
async function resolverDirMigrations(): Promise<string> {
  const candidatos = [
    join(dirname(fileURLToPath(import.meta.url)), "migrations"),
    join(process.cwd(), "src", "db", "migrations"),
    join(process.cwd(), "migrations"),
  ];
  for (const c of candidatos) {
    try {
      await access(c);
      return c;
    } catch {
      /* tenta o próximo */
    }
  }
  // Último recurso: o caminho ao lado do módulo (erro claro depois se faltar).
  return candidatos[0]!;
}

// Advisory lock: um número arbitrário porém fixo do app. Garante que apenas uma
// instância aplique migrations por vez no boot.
const ADVISORY_LOCK_KEY = 918273645;

let migracoesAplicadas = false;
let promessaEmAndamento: Promise<void> | null = null;

/**
 * Divide um arquivo SQL em statements individuais.
 *
 * Regras:
 *  - respeita blocos `$$ ... $$` (funções / DO blocks), onde `;` não separa;
 *  - ignora comentários de linha `-- ...`;
 *  - aplica statement a statement para permitir `ALTER TYPE ... ADD VALUE`
 *    isolado (que não pode rodar junto com o uso do enum na mesma transação).
 */
export function dividirStatements(sql: string): string[] {
  const statements: string[] = [];
  let atual = "";
  let dentroDollar = false;
  let dollarTag = "";

  const linhas = sql.split("\n");
  for (const linhaRaw of linhas) {
    const linha = linhaRaw;
    const semComentario = dentroDollar ? linha : removerComentarioLinha(linha);

    let i = 0;
    while (i < semComentario.length) {
      const resto = semComentario.slice(i);

      if (!dentroDollar) {
        const match = /^\$([A-Za-z_]*)\$/.exec(resto);
        if (match) {
          dentroDollar = true;
          dollarTag = match[0];
          atual += match[0];
          i += match[0].length;
          continue;
        }
        if (semComentario[i] === ";") {
          const trimmed = atual.trim();
          if (trimmed) statements.push(trimmed);
          atual = "";
          i += 1;
          continue;
        }
      } else if (resto.startsWith(dollarTag)) {
        atual += dollarTag;
        i += dollarTag.length;
        dentroDollar = false;
        dollarTag = "";
        continue;
      }

      atual += semComentario[i];
      i += 1;
    }
    atual += "\n";
  }

  const final = atual.trim();
  if (final) statements.push(final);
  return statements;
}

function removerComentarioLinha(linha: string): string {
  // Remove `-- ...` mas preserva `--` dentro de strings simples.
  let dentroString = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (c === "'") dentroString = !dentroString;
    if (!dentroString && c === "-" && linha[i + 1] === "-") {
      return linha.slice(0, i);
    }
  }
  return linha;
}

async function listarArquivosMigration(dir: string): Promise<string[]> {
  const entries = await readdir(dir);
  return entries
    .filter((f) => f.endsWith(".sql"))
    .sort((a, b) => a.localeCompare(b, "en"));
}

/**
 * Aplica todas as migrations pendentes, uma vez por processo.
 * Idempotente: só aplica o que ainda não está registrado em schema_migrations.
 */
export async function runMigrations(): Promise<void> {
  if (migracoesAplicadas) return;
  if (promessaEmAndamento) return promessaEmAndamento;

  promessaEmAndamento = (async () => {
    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("SELECT pg_advisory_lock($1)", [ADVISORY_LOCK_KEY]);

      await client.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
          nome       TEXT PRIMARY KEY,
          aplicada_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      const aplicadasRes = await client.query<{ nome: string }>(
        "SELECT nome FROM schema_migrations",
      );
      const aplicadas = new Set(aplicadasRes.rows.map((r) => r.nome));

      const dirMigrations = await resolverDirMigrations();
      const arquivos = await listarArquivosMigration(dirMigrations);
      for (const arquivo of arquivos) {
        if (aplicadas.has(arquivo)) continue;

        const sql = await readFile(join(dirMigrations, arquivo), "utf8");
        const statements = dividirStatements(sql);

        console.log(
          `[migrate] aplicando ${arquivo} (${statements.length} statements)`,
        );

        // Statement a statement, sem transação envolvente — permite
        // ALTER TYPE ... ADD VALUE isolado. Cada arquivo é idempotente.
        for (const stmt of statements) {
          try {
            await client.query(stmt);
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            throw new Error(
              `[migrate] falha em ${arquivo}:\n${stmt.slice(0, 200)}\n→ ${msg}`,
            );
          }
        }

        await client.query(
          "INSERT INTO schema_migrations (nome) VALUES ($1) ON CONFLICT DO NOTHING",
          [arquivo],
        );
      }

      migracoesAplicadas = true;
      console.log("[migrate] migrations em dia.");
    } finally {
      await client
        .query("SELECT pg_advisory_unlock($1)", [ADVISORY_LOCK_KEY])
        .catch(() => {});
      client.release();
    }
  })();

  try {
    await promessaEmAndamento;
  } finally {
    promessaEmAndamento = null;
  }
}

/**
 * Garante migrations aplicadas antes de servir. Chamado no início de rotas/
 * páginas que tocam o banco. Barato após a 1ª execução (flag em memória).
 */
export async function garantirBanco(): Promise<void> {
  if (migracoesAplicadas) return;
  await runMigrations();
}
