import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { getPool, queryOne, query } from "@/db/pool";
import { setRaiz } from "@/dominio/fontes-repo";
import { salvarCredencial } from "@/config/credenciais";
import { salvarModeloIA } from "@/config/modelos-ia";
import { gerarAta } from "@/dominio/gerar-ata";
import { lerMd } from "@/dominio/base-store";
import { listarAtas } from "@/dominio/atas-repo";

async function main() {
  const env = await readFile(".env", "utf8");
  for (const l of env.split("\n")) {
    const t = l.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i > -1) process.env[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }
  const u = await queryOne<{ id: string }>(
    "SELECT id FROM usuario WHERE email='marcelo.murilo.silva@gmail.com'",
  );
  const adminId = u!.id;

  // servidor IA fake (OpenAI-compatible)
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      res.setHeader("content-type", "application/json");
      res.end(
        JSON.stringify({
          choices: [
            { message: { content: "# Ata\n## Decisões\n- Aprovado o plano." } },
          ],
        }),
      );
    });
  });
  await new Promise<void>((r) => server.listen(0, r));
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  const baseUrl = `http://127.0.0.1:${port}/v1`;

  await setRaiz("/tmp/sc-ata-teste", adminId);
  await salvarCredencial("AI_BASE_URL", baseUrl, adminId);
  await salvarCredencial("AI_API_KEY", "sk-fake", adminId);
  await salvarModeloIA("GERACAO_ATA", { fornecedor: "openai", modelo: "gpt-4o-mini", versaoPrompt: "v1" }, adminId);

  const ata = await gerarAta(
    "Reunião de Planejamento",
    "Fulano: precisamos definir o plano. Beltrano: aprovado. Discussão longa sobre prazos e responsáveis.",
  );
  console.log("ATA_CRIADA:", ata.titulo, "->", ata.mdDestino);
  console.log("PROMPT_VERSAO:", ata.promptVersao);

  const conteudoAta = await lerMd(ata.mdDestino);
  console.log("ATA_TEM_DECISOES:", conteudoAta?.includes("Decisões"));
  const transc = await lerMd(ata.transcricaoArquivo);
  console.log("TRANSCRICAO_PRESERVADA:", transc?.includes("precisamos definir"));

  const todas = await listarAtas();
  console.log("TOTAL_ATAS:", todas.length);

  server.close();
  // limpa credenciais/config de teste
  await query("DELETE FROM config_credencial WHERE chave IN ('AI_BASE_URL','AI_API_KEY')");
  await query("UPDATE config_modelo_ia SET fornecedor=NULL, modelo=NULL, versao_prompt=NULL WHERE servico='GERACAO_ATA'");
  await query("DELETE FROM base_config");
  await getPool().end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
