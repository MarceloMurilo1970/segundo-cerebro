import { credencial } from "@/config/credenciais";
import { buscarModeloIA, type ServicoIA } from "@/config/modelos-ia";

export interface ConfigIA {
  baseUrl: string;
  apiKey: string;
  modelo: string;
}

/**
 * Resolve a config de IA para um serviço, em runtime (banco→env).
 * A base/chave vêm de config_credencial (AI_*); o modelo vem de
 * config_modelo_ia por serviço (com fallback para AI_MODEL).
 * Retorna null se algo essencial faltar → o recurso degrada sem quebrar.
 */
export async function resolverConfigIA(
  servico: ServicoIA,
): Promise<ConfigIA | null> {
  const baseUrl = await credencial("AI_BASE_URL");
  const apiKey = await credencial("AI_API_KEY");
  if (!baseUrl || !apiKey) return null;

  const modeloServico = await buscarModeloIA(servico);
  const modelo = modeloServico?.modelo || (await credencial("AI_MODEL"));
  if (!modelo) return null;

  return { baseUrl: baseUrl.replace(/\/+$/, ""), apiKey, modelo };
}

export interface MensagemChat {
  role: "system" | "user" | "assistant";
  content: string;
}

/**
 * Chama um endpoint OpenAI-compatible (/chat/completions). Lança em falha.
 * O chamador é responsável por tratar a ausência de config (resolverConfigIA).
 */
export async function chat(
  servico: ServicoIA,
  mensagens: MensagemChat[],
  opcoes?: { temperatura?: number; maxTokens?: number },
): Promise<string> {
  const cfg = await resolverConfigIA(servico);
  if (!cfg) {
    throw new Error(
      `IA não configurada para o serviço ${servico}. Configure em Integrações.`,
    );
  }

  const resp = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      model: cfg.modelo,
      messages: mensagens,
      temperature: opcoes?.temperatura ?? 0.2,
      max_tokens: opcoes?.maxTokens,
    }),
  });

  if (!resp.ok) {
    const detalhe = await resp.text().catch(() => "");
    throw new Error(`IA respondeu ${resp.status}: ${detalhe.slice(0, 300)}`);
  }

  const dados = (await resp.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const conteudo = dados.choices?.[0]?.message?.content;
  if (!conteudo) throw new Error("Resposta da IA sem conteúdo.");
  return conteudo;
}

/**
 * Testa a conexão com o provedor de IA (usa o serviço para resolver o modelo).
 * Faz uma chamada mínima. Não lança: retorna { ok, detalhe }.
 */
export async function testarIA(
  servico: ServicoIA,
): Promise<{ ok: boolean; detalhe: string }> {
  const cfg = await resolverConfigIA(servico);
  if (!cfg) {
    return {
      ok: false,
      detalhe:
        "IA não configurada (faltam AI_BASE_URL/AI_API_KEY ou modelo do serviço).",
    };
  }
  try {
    const r = await chat(servico, [
      { role: "user", content: "responda apenas: ok" },
    ], { maxTokens: 5 });
    return { ok: true, detalhe: `Modelo ${cfg.modelo} respondeu: ${r.trim().slice(0, 40)}` };
  } catch (e) {
    return { ok: false, detalhe: e instanceof Error ? e.message : String(e) };
  }
}
