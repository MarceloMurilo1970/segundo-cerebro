import { createHash } from "node:crypto";
import { join } from "node:path";
import {
  listarDelta,
  baixarConteudo,
  graphConfigurado,
} from "@/dominio/graph/cliente";
import {
  listarFontes,
  buscarFonte,
  salvarDeltaToken,
  registrarErroFonte,
  type Fonte,
} from "@/dominio/fontes-repo";
import { buscarItem, upsertItem } from "@/dominio/itens-repo";
import { converterParaMarkdown, classificar } from "@/dominio/conversao";
import { gravarMd, garantirEstruturaBase } from "@/dominio/base-store";
import { comFrontmatter } from "@/dominio/frontmatter";
import { iaConfigurada } from "@/config/modelos-ia";
import { ocrParaTexto } from "@/dominio/worker/ocr";

export interface ResultadoIngestao {
  fonte: string;
  processados: number;
  ok: number;
  erros: number;
  aguardandoOcr: number;
  detalhes: string[];
}

function sha256(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}

function trocarExtensaoMd(caminho: string): string {
  return caminho.replace(/\.[^.]+$/, "") + ".md";
}

/**
 * Processa uma fonte: enumera mudanças via delta, converte cada arquivo novo/
 * modificado para .md e grava no espelho (versionando o anterior).
 * Deduplica por hash (não reprocessa inalterados).
 */
export async function processarFonte(fonte: Fonte): Promise<ResultadoIngestao> {
  const res: ResultadoIngestao = {
    fonte: fonte.nome,
    processados: 0,
    ok: 0,
    erros: 0,
    aguardandoOcr: 0,
    detalhes: [],
  };

  await garantirEstruturaBase();

  const { itens, deltaTokenProximo } = await listarDelta(
    fonte.caminhoOrigem,
    fonte.deltaToken,
  );

  for (const item of itens) {
    res.processados++;

    // Remoções: registramos mas não apagamos o .md (base é preservada).
    if (item.removido) {
      res.detalhes.push(`removido na origem (mantido no espelho): ${item.name}`);
      continue;
    }

    const hashOrigem = item.hash ?? item.ctag ?? item.id;
    const existente = await buscarItem(fonte.id, item.caminhoRelativo);

    // Dedupe: hash inalterado → pula.
    if (existente && existente.hashOrigem === hashOrigem && existente.status === "OK") {
      continue;
    }

    const destinoRel = join(
      "espelhos",
      fonte.subpastaEspelho,
      trocarExtensaoMd(item.caminhoRelativo),
    );

    try {
      const buffer = await baixarConteudo(item.id);
      const conv = await converterParaMarkdown(item.name, buffer);

      let corpo = conv.markdown;
      let metodo = conv.metodo;

      // Precisa de OCR e o serviço está configurado → tenta OCR.
      if (conv.precisaOcr) {
        if (await iaConfigurada("OCR")) {
          corpo = await ocrParaTexto(buffer, item.name);
          metodo = "ocr";
        } else {
          // OCR não configurado: item fica pendente (não trava a fonte).
          await upsertItem({
            fonteId: fonte.id,
            arquivoOrigem: item.caminhoRelativo,
            hashOrigem,
            mdDestino: null,
            metodo: "ocr",
            status: "FILA",
            erro: "Aguardando configuração de OCR.",
          });
          res.aguardandoOcr++;
          res.detalhes.push(`aguardando OCR: ${item.name}`);
          continue;
        }
      }

      const versaoItem = existente ? existente.versao + (existente.hashOrigem !== hashOrigem ? 1 : 0) : 1;
      const md = comFrontmatter(
        {
          tipo: classificar(item.name).ext.replace(".", "") || "desconhecido",
          data: new Date().toISOString().slice(0, 10),
          fonte: fonte.nome,
          arquivo_original: item.caminhoRelativo,
          metodo_conversao: metodo,
          versao: versaoItem,
          revisar: metodo === "ocr",
        },
        corpo,
      );

      await gravarMd(destinoRel, md);
      await upsertItem({
        fonteId: fonte.id,
        arquivoOrigem: item.caminhoRelativo,
        hashOrigem,
        mdDestino: destinoRel,
        metodo,
        status: "OK",
      });
      res.ok++;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await upsertItem({
        fonteId: fonte.id,
        arquivoOrigem: item.caminhoRelativo,
        hashOrigem,
        mdDestino: null,
        metodo: null,
        status: "ERRO",
        erro: msg,
      });
      res.erros++;
      res.detalhes.push(`erro em ${item.name}: ${msg}`);
    }
  }

  await salvarDeltaToken(fonte.id, deltaTokenProximo);
  return res;
}

/** Processa todas as fontes ativas. */
export async function processarTodasFontes(): Promise<ResultadoIngestao[]> {
  if (!(await graphConfigurado())) {
    throw new Error(
      "Microsoft Graph não configurado — ingestão indisponível. Configure em Integrações.",
    );
  }
  const fontes = (await listarFontes()).filter((f) => f.ativa);
  const resultados: ResultadoIngestao[] = [];
  for (const fonte of fontes) {
    try {
      resultados.push(await processarFonte(fonte));
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await registrarErroFonte(fonte.id, msg);
      resultados.push({
        fonte: fonte.nome,
        processados: 0,
        ok: 0,
        erros: 1,
        aguardandoOcr: 0,
        detalhes: [msg],
      });
    }
  }
  return resultados;
}

export async function processarFontePorId(
  id: string,
): Promise<ResultadoIngestao> {
  const fonte = await buscarFonte(id);
  if (!fonte) throw new Error("Fonte não encontrada.");
  return processarFonte(fonte);
}
