import { mkdir, writeFile, readFile, rename, readdir, stat } from "node:fs/promises";
import { join, dirname, basename } from "node:path";
import { getRaiz } from "./fontes-repo";
import { graphConfigurado, subirTexto } from "./graph/cliente";

/**
 * Armazenamento da base Markdown.
 *
 * Estratégia: a base canônica vive no OneDrive (escrita via Graph) e é
 * sincronizada para o Mac. Localmente, mantemos uma cópia sob a Raiz (que no
 * ambiente do usuário é a pasta do OneDrive). Assim o worker funciona tanto
 * localmente (sem Graph) quanto integrado (com Graph): grava local sempre e,
 * quando o Graph está configurado, também empurra via Graph.
 *
 * Estrutura sob a Raiz:
 *   atas/  atas/_transcricoes/  espelhos/<fonte>/  _indices/  _versoes/
 */

export async function raizLocal(): Promise<string> {
  const raiz = await getRaiz();
  if (!raiz) {
    throw new Error(
      "Raiz da base não configurada (defina em Fontes/Parâmetros).",
    );
  }
  return raiz;
}

async function garantirDir(caminho: string): Promise<void> {
  await mkdir(caminho, { recursive: true });
}

function carimbo(): string {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

/**
 * Grava um arquivo .md na base. Se já existir com conteúdo diferente, move o
 * anterior para `_versoes/<caminho>.<carimbo>.md` antes de sobrescrever
 * (versionamento — não sobrescrever sem preservar). Também empurra via Graph
 * quando configurado.
 *
 * `caminhoRelativo` é relativo à Raiz (ex.: "espelhos/fonte1/doc.md").
 */
export async function gravarMd(
  caminhoRelativo: string,
  conteudo: string,
): Promise<{ versionouAnterior: boolean }> {
  const raiz = await raizLocal();
  const destino = join(raiz, caminhoRelativo);
  await garantirDir(dirname(destino));

  let versionouAnterior = false;
  try {
    const atual = await readFile(destino, "utf8");
    if (atual !== conteudo) {
      // Preserva a versão anterior em _versoes/ com carimbo de data.
      const versaoRel = join(
        "_versoes",
        `${caminhoRelativo}.${carimbo()}.md`,
      );
      const versaoAbs = join(raiz, versaoRel);
      await garantirDir(dirname(versaoAbs));
      await rename(destino, versaoAbs).catch(async () => {
        // rename entre dispositivos pode falhar; cai para copiar conteúdo.
        await writeFile(versaoAbs, atual);
      });
      versionouAnterior = true;
    } else {
      // Conteúdo idêntico: nada a fazer.
      return { versionouAnterior: false };
    }
  } catch {
    // Não existia: primeira gravação.
  }

  await writeFile(destino, conteudo, "utf8");

  // Espelha no OneDrive via Graph, quando configurado (best-effort).
  if (await graphConfigurado()) {
    await subirTexto(caminhoRelativo, conteudo).catch((e) => {
      console.error(`[base] falha ao subir via Graph ${caminhoRelativo}:`, e);
    });
  }

  return { versionouAnterior };
}

export async function lerMd(caminhoRelativo: string): Promise<string | null> {
  let raiz: string;
  try {
    raiz = await raizLocal();
  } catch {
    // Raiz não configurada: trata como "não encontrado" (sem quebrar a página).
    return null;
  }
  try {
    return await readFile(join(raiz, caminhoRelativo), "utf8");
  } catch {
    return null;
  }
}

export interface ArquivoBase {
  caminhoRelativo: string;
  tamanho: number;
  modificadoEm: Date;
}

/** Lista recursivamente os .md da base, ignorando _versoes/. */
export async function listarBase(): Promise<ArquivoBase[]> {
  const raiz = await raizLocal();
  const resultado: ArquivoBase[] = [];

  async function andar(dirAbs: string, rel: string): Promise<void> {
    let entradas;
    try {
      entradas = await readdir(dirAbs, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entradas) {
      if (e.name === "_versoes") continue;
      const abs = join(dirAbs, e.name);
      const relFilho = rel ? join(rel, e.name) : e.name;
      if (e.isDirectory()) {
        await andar(abs, relFilho);
      } else if (e.name.endsWith(".md")) {
        const s = await stat(abs);
        resultado.push({
          caminhoRelativo: relFilho,
          tamanho: s.size,
          modificadoEm: s.mtime,
        });
      }
    }
  }

  await andar(raiz, "");
  return resultado.sort((a, b) =>
    a.caminhoRelativo.localeCompare(b.caminhoRelativo),
  );
}

/** Garante a estrutura de pastas base sob a Raiz. */
export async function garantirEstruturaBase(): Promise<void> {
  const raiz = await raizLocal();
  for (const sub of [
    "atas",
    join("atas", "_transcricoes"),
    "espelhos",
    "_indices",
    "_versoes",
  ]) {
    await garantirDir(join(raiz, sub));
  }
}

export { basename };
