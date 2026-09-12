import { readFile } from "node:fs/promises";
import { processarTodasFontes } from "./ingestao";
import { getPool } from "@/db/pool";

/**
 * Worker de ingestão — executa uma passada por todas as fontes ativas.
 * Uso: `npm run worker` (uma passada) ou `npm run worker -- --loop <segundos>`.
 */
async function carregarEnv() {
  try {
    const conteudo = await readFile(".env", "utf8");
    for (const linha of conteudo.split("\n")) {
      const t = linha.trim();
      if (!t || t.startsWith("#")) continue;
      const i = t.indexOf("=");
      if (i === -1) continue;
      const chave = t.slice(0, i).trim();
      if (!(chave in process.env)) process.env[chave] = t.slice(i + 1).trim();
    }
  } catch {
    /* usa ambiente atual */
  }
}

async function umaPassada() {
  const resultados = await processarTodasFontes();
  for (const r of resultados) {
    console.log(
      `[worker] ${r.fonte}: processados=${r.processados} ok=${r.ok} erros=${r.erros} aguardandoOcr=${r.aguardandoOcr}`,
    );
    for (const d of r.detalhes) console.log(`   - ${d}`);
  }
}

async function main() {
  await carregarEnv();

  const loopIdx = process.argv.indexOf("--loop");
  if (loopIdx >= 0) {
    const seg = Number.parseInt(process.argv[loopIdx + 1] ?? "60", 10) || 60;
    console.log(`[worker] modo loop a cada ${seg}s. Ctrl+C para parar.`);
    for (;;) {
      try {
        await umaPassada();
      } catch (e) {
        console.error("[worker] erro na passada:", e instanceof Error ? e.message : e);
      }
      await new Promise((r) => setTimeout(r, seg * 1000));
    }
  } else {
    await umaPassada();
    await getPool().end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
