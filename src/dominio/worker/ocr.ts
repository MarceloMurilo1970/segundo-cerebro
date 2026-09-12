import { extname } from "node:path";
import { resolverConfigIA } from "@/ia/cliente";

/**
 * OCR de um documento/imagem via provedor de IA (dialeto OpenAI-compatible,
 * entrada multimodal). Requer o serviço OCR configurado em Integrações.
 * Lança se não configurado — o chamador (worker) trata deixando o item na fila.
 */
export async function ocrParaTexto(
  conteudo: Buffer,
  nomeArquivo: string,
): Promise<string> {
  const cfg = await resolverConfigIA("OCR");
  if (!cfg) {
    throw new Error("Serviço de OCR não configurado.");
  }

  const mime = mimePorExtensao(nomeArquivo);
  const dataUrl = `data:${mime};base64,${conteudo.toString("base64")}`;

  const resp = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      model: cfg.modelo,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Extraia todo o texto legível deste documento em Markdown, preservando a estrutura. Responda apenas com o conteúdo.",
            },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
      temperature: 0,
    }),
  });

  if (!resp.ok) {
    const t = await resp.text().catch(() => "");
    throw new Error(`OCR respondeu ${resp.status}: ${t.slice(0, 200)}`);
  }
  const dados = (await resp.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return dados.choices?.[0]?.message?.content ?? "";
}

function mimePorExtensao(nome: string): string {
  const ext = extname(nome).toLowerCase();
  const mapa: Record<string, string> = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".bmp": "image/bmp",
    ".tiff": "image/tiff",
    ".pdf": "application/pdf",
  };
  return mapa[ext] ?? "application/octet-stream";
}
