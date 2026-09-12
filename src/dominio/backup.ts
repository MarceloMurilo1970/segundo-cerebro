import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { raizLocal, listarBase } from "@/dominio/base-store";

function execGit(
  args: string[],
  cwd: string,
): Promise<{ code: number; out: string; err: string }> {
  return new Promise((resolve) => {
    const p = spawn("git", args, { cwd });
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d.toString()));
    p.stderr.on("data", (d) => (err += d.toString()));
    p.on("error", (e) => resolve({ code: -1, out, err: err + String(e) }));
    p.on("close", (code) => resolve({ code: code ?? -1, out, err }));
  });
}

/**
 * Espelho Git da base: inicializa o repo (se preciso) e faz um commit com
 * todos os .md atuais. Backup independente do sync do OneDrive.
 * Retorna um resumo. Não lança em falhas comuns — devolve detalhe.
 */
export async function backupGit(): Promise<{
  ok: boolean;
  detalhe: string;
}> {
  let raiz: string;
  try {
    raiz = await raizLocal();
  } catch (e) {
    return { ok: false, detalhe: e instanceof Error ? e.message : String(e) };
  }

  const check = await execGit(["rev-parse", "--is-inside-work-tree"], raiz);
  if (check.code !== 0) {
    const init = await execGit(["init"], raiz);
    if (init.code !== 0) {
      return { ok: false, detalhe: `git init falhou: ${init.err}` };
    }
  }

  await execGit(["add", "--all"], raiz);
  const msg = `backup ${new Date().toISOString()}`;
  const commit = await execGit(["commit", "-m", msg], raiz);
  if (commit.code !== 0) {
    if (/nothing to commit/i.test(commit.out + commit.err)) {
      return { ok: true, detalhe: "Nada novo para versionar (base em dia)." };
    }
    return { ok: false, detalhe: `git commit falhou: ${commit.err || commit.out}` };
  }
  return { ok: true, detalhe: `Commit criado: ${msg}` };
}

export interface RelatorioIntegridade {
  totalArquivos: number;
  totalBytes: number;
  itens: { caminho: string; sha256: string; bytes: number }[];
  geradoEm: string;
}

/**
 * Relatório de integridade: percorre os .md da base e calcula o SHA-256 de cada
 * um. Serve para comparar o que foi gerado × o que está na nuvem (o consumidor
 * pode diffar dois relatórios).
 */
export async function relatorioIntegridade(): Promise<RelatorioIntegridade> {
  const raiz = await raizLocal();
  const arquivos = await listarBase();
  const itens: RelatorioIntegridade["itens"] = [];
  let totalBytes = 0;

  for (const a of arquivos) {
    const buf = await readFile(join(raiz, a.caminhoRelativo));
    const sha = createHash("sha256").update(buf).digest("hex");
    itens.push({ caminho: a.caminhoRelativo, sha256: sha, bytes: buf.length });
    totalBytes += buf.length;
  }

  return {
    totalArquivos: itens.length,
    totalBytes,
    itens,
    geradoEm: new Date().toISOString(),
  };
}
