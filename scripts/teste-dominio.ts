import { readFile } from "node:fs/promises";
import { getPool } from "@/db/pool";
import { setRaiz, getRaiz, criarFonte, listarFontes, removerFonte } from "@/dominio/fontes-repo";
import { gravarMd, lerMd, listarBase, garantirEstruturaBase } from "@/dominio/base-store";
import { converterParaMarkdown, classificar } from "@/dominio/conversao";
import { comFrontmatter, semFrontmatter } from "@/dominio/frontmatter";

async function main() {
  const env = await readFile(".env", "utf8");
  for (const l of env.split("\n")) {
    const t = l.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i > -1) process.env[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }

  const master = "00000000-0000-0000-0000-000000000000"; // placeholder
  const { queryOne } = await import("@/db/pool");
  const u = await queryOne<{ id: string }>(
    "SELECT id FROM usuario WHERE email='marcelo.murilo.silva@gmail.com'",
  );
  const adminId = u!.id;

  // 1) raiz local temporaria
  const raiz = "/tmp/sc-base-teste";
  await setRaiz(raiz, adminId);
  console.log("RAIZ:", await getRaiz());
  await garantirEstruturaBase();

  // 2) classificacao de tipos
  console.log("classif .md:", JSON.stringify(classificar("nota.md")));
  console.log("classif .docx:", JSON.stringify(classificar("doc.docx")));
  console.log("classif .png:", JSON.stringify(classificar("scan.png")));

  // 3) conversao .md = copia
  const conv = await converterParaMarkdown("nota.md", Buffer.from("# Olá\nconteúdo"));
  console.log("CONV_MD metodo:", conv.metodo, "precisaOcr:", conv.precisaOcr);
  const convImg = await converterParaMarkdown("scan.png", Buffer.from("fake"));
  console.log("CONV_IMG metodo:", convImg.metodo, "precisaOcr:", convImg.precisaOcr);

  // 4) gravar + versionar
  const md1 = comFrontmatter(
    { tipo: "md", data: "2026-09-12", fonte: "Teste", arquivo_original: "nota.md", metodo_conversao: "copia", versao: 1, revisar: false },
    "Primeira versão",
  );
  const r1 = await gravarMd("espelhos/teste/nota.md", md1);
  console.log("GRAVAR1 versionouAnterior:", r1.versionouAnterior);

  const md2 = comFrontmatter(
    { tipo: "md", data: "2026-09-12", fonte: "Teste", arquivo_original: "nota.md", metodo_conversao: "copia", versao: 2, revisar: false },
    "Segunda versão (mudou)",
  );
  const r2 = await gravarMd("espelhos/teste/nota.md", md2);
  console.log("GRAVAR2 versionouAnterior:", r2.versionouAnterior, "(esperado true)");

  const r3 = await gravarMd("espelhos/teste/nota.md", md2);
  console.log("GRAVAR3 (identico) versionouAnterior:", r3.versionouAnterior, "(esperado false)");

  // 5) ler de volta e listar
  const lido = await lerMd("espelhos/teste/nota.md");
  console.log("CORPO_ATUAL:", semFrontmatter(lido ?? "").trim());
  const base = await listarBase();
  console.log("BASE_ARQUIVOS:", base.map((b) => b.caminhoRelativo).join(", "));

  // 6) CRUD fonte
  const f = await criarFonte("Fonte Teste XYZ", "Documentos/XYZ");
  console.log("FONTE_CRIADA subpasta:", f.subpastaEspelho);
  const fontes = await listarFontes();
  console.log("FONTES:", fontes.map((x) => `${x.nome}[${x.ativa}]`).join(", "));
  await removerFonte(f.id);
  console.log("FONTE_REMOVIDA");

  await getPool().end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
