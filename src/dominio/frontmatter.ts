export interface Frontmatter {
  tipo: string;
  data: string;
  fonte: string;
  arquivo_original: string;
  metodo_conversao: string;
  versao: number;
  revisar: boolean;
  [extra: string]: string | number | boolean;
}

/** Serializa frontmatter YAML simples + corpo em Markdown. */
export function comFrontmatter(fm: Frontmatter, corpo: string): string {
  const linhas = Object.entries(fm).map(([k, v]) => {
    const valor =
      typeof v === "string" ? `"${v.replace(/"/g, '\\"')}"` : String(v);
    return `${k}: ${valor}`;
  });
  return `---\n${linhas.join("\n")}\n---\n\n${corpo}\n`;
}

/** Extrai o corpo (sem frontmatter), se houver. */
export function semFrontmatter(md: string): string {
  const m = /^---\n[\s\S]*?\n---\n?/.exec(md);
  return m ? md.slice(m[0].length).replace(/^\n+/, "") : md;
}
