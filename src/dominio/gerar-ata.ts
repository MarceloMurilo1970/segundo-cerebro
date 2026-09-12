import { join } from "node:path";
import { chat } from "@/ia/cliente";
import { iaConfigurada } from "@/config/modelos-ia";
import { gravarMd, garantirEstruturaBase } from "@/dominio/base-store";
import { comFrontmatter } from "@/dominio/frontmatter";
import { promptAtivo, criarAta, type Ata } from "@/dominio/atas-repo";

const PROMPT_PADRAO = `Você é um assistente que transforma transcrições de reunião em atas claras e objetivas em Markdown.
Estruture a ata com: título, data, participantes (se identificáveis), pauta, decisões, e itens de ação (responsável + prazo quando houver).
Não invente informações. Responda apenas com o Markdown da ata.`;

function slug(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
}

export class GeracaoAtaIndisponivel extends Error {
  constructor() {
    super(
      "Serviço GERACAO_ATA não configurado. Configure fornecedor/modelo em Integrações.",
    );
    this.name = "GeracaoAtaIndisponivel";
  }
}

/**
 * Gera uma ata a partir de uma transcrição:
 *  1. guarda a transcrição em atas/_transcricoes/
 *  2. chama GERACAO_ATA (IA) com o prompt ativo (ou padrão)
 *  3. grava a ata em atas/
 *  4. registra a ata no banco (vínculo + versão de prompt)
 *
 * Se GERACAO_ATA não estiver configurado, lança GeracaoAtaIndisponivel
 * (o já-texto segue normal; só a geração de ata aguarda config).
 */
export async function gerarAta(
  titulo: string,
  transcricao: string,
): Promise<Ata> {
  if (!(await iaConfigurada("GERACAO_ATA"))) {
    throw new GeracaoAtaIndisponivel();
  }

  await garantirEstruturaBase();

  const carimboData = new Date().toISOString().slice(0, 10);
  const nomeBase = `${carimboData}-${slug(titulo) || "reuniao"}`;

  // 1) transcrição original preservada junto
  const transcRel = join("atas", "_transcricoes", `${nomeBase}.md`);
  const transcMd = comFrontmatter(
    {
      tipo: "transcricao",
      data: carimboData,
      fonte: "upload",
      arquivo_original: `${nomeBase}.txt`,
      metodo_conversao: "copia",
      versao: 1,
      revisar: false,
    },
    transcricao,
  );
  await gravarMd(transcRel, transcMd);

  // 2) gera a ata via IA
  const prompt = await promptAtivo("GERACAO_ATA");
  const sistema = prompt?.conteudo ?? PROMPT_PADRAO;
  const versaoPrompt = prompt?.versao ?? "padrao";

  const corpoAta = await chat("GERACAO_ATA", [
    { role: "system", content: sistema },
    {
      role: "user",
      content: `Título sugerido: ${titulo}\n\nTranscrição:\n${transcricao}`,
    },
  ]);

  // 3) grava a ata
  const ataRel = join("atas", `${nomeBase}.md`);
  const ataMd = comFrontmatter(
    {
      tipo: "ata",
      data: carimboData,
      fonte: "geracao_ata",
      arquivo_original: transcRel,
      metodo_conversao: "ia",
      versao: 1,
      revisar: true,
      prompt_versao: versaoPrompt,
    },
    corpoAta,
  );
  await gravarMd(ataRel, ataMd);

  // 4) registra no banco
  return criarAta({
    titulo,
    mdDestino: ataRel,
    transcricaoArquivo: transcRel,
    promptVersao: versaoPrompt,
  });
}
