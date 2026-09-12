import { listarBase, lerMd, gravarMd } from "@/dominio/base-store";

/** Extrai pares chave: valor do frontmatter YAML simples. */
function lerFrontmatter(md: string): Record<string, string> {
  const m = /^---\n([\s\S]*?)\n---/.exec(md);
  const bloco = m?.[1];
  if (!bloco) return {};
  const fm: Record<string, string> = {};
  for (const linha of bloco.split("\n")) {
    const i = linha.indexOf(":");
    if (i === -1) continue;
    const k = linha.slice(0, i).trim();
    let v = linha.slice(i + 1).trim();
    v = v.replace(/^"(.*)"$/, "$1");
    if (k) fm[k] = v;
  }
  return fm;
}

/**
 * Gera/atualiza índices (MOCs) em _indices/, agrupando por metadados do
 * frontmatter: por tipo, por fonte e por ano (derivado de `data`).
 */
export async function gerarIndices(): Promise<{ arquivos: string[]; itens: number }> {
  const arquivos = await listarBase();
  const porTipo = new Map<string, string[]>();
  const porFonte = new Map<string, string[]>();
  const porAno = new Map<string, string[]>();

  let itens = 0;
  for (const a of arquivos) {
    if (a.caminhoRelativo.startsWith("_indices/")) continue;
    const md = await lerMd(a.caminhoRelativo);
    if (!md) continue;
    const fm = lerFrontmatter(md);
    itens++;

    const link = `- [${fm["arquivo_original"] ?? a.caminhoRelativo}](../${a.caminhoRelativo})`;
    const tipo = fm["tipo"] ?? "sem-tipo";
    const fonte = fm["fonte"] ?? "sem-fonte";
    const ano = (fm["data"] ?? "").slice(0, 4) || "sem-data";

    (porTipo.get(tipo) ?? porTipo.set(tipo, []).get(tipo)!).push(link);
    (porFonte.get(fonte) ?? porFonte.set(fonte, []).get(fonte)!).push(link);
    (porAno.get(ano) ?? porAno.set(ano, []).get(ano)!).push(link);
  }

  const gerados: string[] = [];

  async function escreverMoc(
    nome: string,
    titulo: string,
    grupos: Map<string, string[]>,
  ) {
    const secoes: string[] = [`# ${titulo}`, ""];
    for (const [chave, links] of [...grupos.entries()].sort()) {
      secoes.push(`## ${chave} (${links.length})`, ...links.sort(), "");
    }
    const rel = `_indices/${nome}`;
    await gravarMd(rel, secoes.join("\n"));
    gerados.push(rel);
  }

  await escreverMoc("por-tipo.md", "Índice por tipo", porTipo);
  await escreverMoc("por-fonte.md", "Índice por fonte", porFonte);
  await escreverMoc("por-ano.md", "Índice por ano", porAno);

  return { arquivos: gerados, itens };
}
