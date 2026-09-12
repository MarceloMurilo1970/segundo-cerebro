import { spawn } from "node:child_process";
import { writeFile, unlink, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, extname } from "node:path";
import type { MetodoConversao } from "./itens-repo";

/** Extensões que o MarkItDown converte para Markdown. */
const CONVERSIVEIS = new Set([
  ".doc",
  ".docx",
  ".pdf",
  ".pptx",
  ".xlsx",
  ".xls",
  ".html",
  ".htm",
  ".txt",
  ".csv",
]);

const JA_MARKDOWN = new Set([".md", ".markdown"]);
const IMAGENS = new Set([".png", ".jpg", ".jpeg", ".tiff", ".bmp", ".gif"]);

export interface ResultadoConversao {
  markdown: string;
  metodo: MetodoConversao;
  /** True quando o arquivo precisa de OCR (imagem/PDF sem texto extraível). */
  precisaOcr: boolean;
}

export function classificar(nomeArquivo: string): {
  ext: string;
  conversivel: boolean;
  jaMarkdown: boolean;
  imagem: boolean;
} {
  const ext = extname(nomeArquivo).toLowerCase();
  return {
    ext,
    conversivel: CONVERSIVEIS.has(ext),
    jaMarkdown: JA_MARKDOWN.has(ext),
    imagem: IMAGENS.has(ext),
  };
}

/**
 * Converte um buffer para Markdown.
 * - `.md` → cópia direta (sem reconversão).
 * - conversíveis → MarkItDown (subprocesso Python).
 * - imagens → sinaliza precisaOcr (o worker aciona o serviço OCR).
 */
export async function converterParaMarkdown(
  nomeArquivo: string,
  conteudo: Buffer,
): Promise<ResultadoConversao> {
  const c = classificar(nomeArquivo);

  if (c.jaMarkdown) {
    return { markdown: conteudo.toString("utf8"), metodo: "copia", precisaOcr: false };
  }

  if (c.imagem) {
    // Sem texto embutido; deixa para o OCR do worker.
    return { markdown: "", metodo: "ocr", precisaOcr: true };
  }

  if (c.conversivel) {
    const md = await rodarMarkItDown(nomeArquivo, conteudo);
    // PDF sem texto extraível volta vazio → aciona OCR.
    if (c.ext === ".pdf" && md.trim().length === 0) {
      return { markdown: "", metodo: "ocr", precisaOcr: true };
    }
    return { markdown: md, metodo: "markitdown", precisaOcr: false };
  }

  // Tipo desconhecido: tenta tratar como texto.
  return {
    markdown: conteudo.toString("utf8"),
    metodo: "copia",
    precisaOcr: false,
  };
}

/**
 * Chama o MarkItDown por subprocesso Python. Requer o pacote `markitdown`
 * instalado no interpretador apontado por MARKITDOWN_PYTHON (default python3).
 * O worker é Node; MarkItDown é Python → ponte por subprocesso.
 */
export async function rodarMarkItDown(
  nomeArquivo: string,
  conteudo: Buffer,
): Promise<string> {
  const python = process.env.MARKITDOWN_PYTHON || "python3";
  const dir = await mkdtemp(join(tmpdir(), "sc-conv-"));
  const arqTemp = join(dir, sanitizarNome(nomeArquivo));
  await writeFile(arqTemp, conteudo);

  // Script inline: usa a API do MarkItDown e imprime o texto no stdout.
  const script = `
import sys
try:
    from markitdown import MarkItDown
except Exception as e:
    sys.stderr.write("markitdown_indisponivel: %s" % e)
    sys.exit(3)
md = MarkItDown()
res = md.convert(sys.argv[1])
sys.stdout.write(res.text_content or "")
`;

  try {
    return await new Promise<string>((resolve, reject) => {
      const proc = spawn(python, ["-c", script, arqTemp], {
        stdio: ["ignore", "pipe", "pipe"],
      });
      let out = "";
      let err = "";
      proc.stdout.on("data", (d) => (out += d.toString()));
      proc.stderr.on("data", (d) => (err += d.toString()));
      proc.on("error", (e) => reject(e));
      proc.on("close", (code) => {
        if (code === 0) resolve(out);
        else if (code === 3)
          reject(
            new Error(
              "MarkItDown não instalado. Rode: pip install markitdown[all]",
            ),
          );
        else reject(new Error(`MarkItDown saiu com código ${code}: ${err.slice(0, 300)}`));
      });
    });
  } finally {
    await unlink(arqTemp).catch(() => {});
  }
}

function sanitizarNome(nome: string): string {
  const base = nome.split(/[\\/]/).pop() ?? "arquivo";
  return base.replace(/[^\w.\-]+/g, "_");
}
