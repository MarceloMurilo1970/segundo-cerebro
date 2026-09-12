import { readFile } from "node:fs/promises";
import { getPool, queryOne } from "@/db/pool";
import { setRaiz, getRaiz } from "@/dominio/fontes-repo";
import { gravarMd, garantirEstruturaBase, listarBase } from "@/dominio/base-store";
import { comFrontmatter } from "@/dominio/frontmatter";
import { gerarIndices } from "@/dominio/indices";
import { backupGit, relatorioIntegridade } from "@/dominio/backup";
import { salvarPrompt, listarPrompts } from "@/dominio/atas-repo";

async function main() {
  const env = await readFile(".env", "utf8");
  for (const l of env.split("\n")) {
    const t = l.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i > -1) process.env[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }
  const u = await queryOne<{ id: string }>(
    "SELECT id FROM usuario WHERE email='marcelo.murilo.silva@gmail.com'",
  );

  const raiz = "/tmp/sc-base-atas";
  await setRaiz(raiz, u!.id);
  await garantirEstruturaBase();
  console.log("RAIZ:", await getRaiz());

  // grava alguns arquivos com frontmatter variado
  await gravarMd(
    "espelhos/fonte-a/doc1.md",
    comFrontmatter({ tipo: "docx", data: "2025-03-10", fonte: "Fonte A", arquivo_original: "doc1.docx", metodo_conversao: "markitdown", versao: 1, revisar: false }, "conteudo sobre projeto alfa"),
  );
  await gravarMd(
    "atas/2026-09-12-reuniao.md",
    comFrontmatter({ tipo: "ata", data: "2026-09-12", fonte: "geracao_ata", arquivo_original: "transc.md", metodo_conversao: "ia", versao: 1, revisar: true }, "decisoes da reuniao beta"),
  );

  // indices
  const idx = await gerarIndices();
  console.log("INDICES gerados:", idx.arquivos.join(", "), "itens:", idx.itens);
  const base = await listarBase();
  console.log("BASE:", base.map((b) => b.caminhoRelativo).join(" | "));

  // integridade
  const rel = await relatorioIntegridade();
  console.log("INTEGRIDADE arquivos:", rel.totalArquivos, "bytes:", rel.totalBytes);
  console.log("  1o sha:", rel.itens[0]?.caminho, rel.itens[0]?.sha256.slice(0, 12));

  // backup git
  const bk = await backupGit();
  console.log("BACKUP:", bk.ok, bk.detalhe);

  // prompt versionado
  await salvarPrompt("GERACAO_ATA", "v1", "Prompt de teste", true);
  const prompts = await listarPrompts("GERACAO_ATA");
  console.log("PROMPTS:", prompts.map((p) => `${p.versao}[ativo=${p.ativo}]`).join(", "));

  await getPool().end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
