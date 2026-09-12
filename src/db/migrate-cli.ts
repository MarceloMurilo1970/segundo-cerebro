import { runMigrations } from "./migrate";
import { getPool } from "./pool";

/**
 * CLI de migrations: `npm run migrate`.
 * Carrega o .env manualmente (tsx não injeta como o Next).
 */
async function carregarEnv() {
  try {
    const { readFile } = await import("node:fs/promises");
    const conteudo = await readFile(".env", "utf8");
    for (const linha of conteudo.split("\n")) {
      const t = linha.trim();
      if (!t || t.startsWith("#")) continue;
      const idx = t.indexOf("=");
      if (idx === -1) continue;
      const chave = t.slice(0, idx).trim();
      const valor = t.slice(idx + 1).trim();
      if (!(chave in process.env)) process.env[chave] = valor;
    }
  } catch {
    // sem .env: usa o ambiente atual
  }
}

async function main() {
  await carregarEnv();
  await runMigrations();
  await getPool().end();
  console.log("Concluído.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
