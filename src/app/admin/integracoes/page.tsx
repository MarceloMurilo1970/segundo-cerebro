import { requirePermissao } from "@/auth/guard";
import { estadoCredenciais, type EstadoCredencial } from "@/config/credenciais";
import { listarModelosIA } from "@/config/modelos-ia";
import { CampoCredencial } from "./CampoCredencial";
import { BotaoTestar } from "./BotaoTestar";
import { ServicoIA } from "./ServicoIA";

export const dynamic = "force-dynamic";

// Rótulos/descrições/placeholders por chave (padrão PRIME).
const META: Record<
  string,
  { rotulo: string; descricao?: string; placeholder?: string }
> = {
  SMTP_HOST: { rotulo: "Servidor", placeholder: "email-smtp.us-east-1.amazonaws.com" },
  SMTP_PORT: { rotulo: "Porta", placeholder: "587" },
  SMTP_SECURE: {
    rotulo: "Conexão segura",
    descricao: "true para 465, false para 587",
    placeholder: "false",
  },
  SMTP_USER: { rotulo: "Usuário SMTP", placeholder: "AKIA..." },
  SMTP_PASS: { rotulo: "Senha SMTP" },
  SMTP_FROM_EMAIL: {
    rotulo: "Remetente (e-mail)",
    placeholder: "noreply@seudominio.com.br",
  },
  SMTP_FROM_NAME: { rotulo: "Nome do remetente", placeholder: "Segundo Cérebro" },
  AI_BASE_URL: {
    rotulo: "URL base",
    placeholder: "https://.../v1",
  },
  AI_API_KEY: { rotulo: "Chave de API" },
  AI_MODEL: {
    rotulo: "Modelo",
    placeholder: "meta.llama-4-maverick-... / gpt-4o-mini",
  },
  GOOGLE_CLIENT_ID: { rotulo: "Client ID" },
  GOOGLE_CLIENT_SECRET: { rotulo: "Client Secret" },
  GRAPH_TENANT_ID: { rotulo: "Tenant ID" },
  GRAPH_CLIENT_ID: { rotulo: "Client ID" },
  GRAPH_CLIENT_SECRET: { rotulo: "Client Secret" },
  GRAPH_DRIVE_ID: { rotulo: "Drive ID" },
};

function campo(c: EstadoCredencial) {
  const m = META[c.chave] ?? { rotulo: c.chave };
  return (
    <CampoCredencial
      key={c.chave}
      chave={c.chave}
      rotulo={m.rotulo}
      descricao={m.descricao}
      placeholder={m.placeholder}
      secreta={c.secreta}
      definido={c.definido}
      valorInicial={c.secreta ? "" : c.valor}
    />
  );
}

export default async function IntegracoesPage() {
  await requirePermissao("INTEGRACOES", "L");
  const [creds, modelos] = await Promise.all([
    estadoCredenciais(),
    listarModelosIA(),
  ]);

  const por = (prefixos: string[]) =>
    creds.filter((c) => prefixos.some((p) => c.chave.startsWith(p)));

  return (
    <div className="stack">
      <h1>IA e Integrações</h1>

      {/* ─── IA por serviço ─────────────────────────────────────────────── */}
      <section className="stack">
        <h2 style={{ marginBottom: 0 }}>Inteligência Artificial por serviço</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Por serviço: fornecedor e modelo ativos e versão de prompt. Trocas
          exigem confirmação e entram na auditoria. Serviços sem modelo ficam
          desativados até a configuração.
        </p>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
            gap: "1rem",
          }}
        >
          {modelos.map((m) => (
            <ServicoIA
              key={m.servico}
              inicial={{
                servico: m.servico,
                fornecedor: m.fornecedor,
                modelo: m.modelo,
                versaoPrompt: m.versaoPrompt,
              }}
            />
          ))}
        </div>
      </section>

      {/* ─── Integrações (credenciais) ──────────────────────────────────── */}
      <section className="stack">
        <h2 style={{ marginBottom: 0 }}>Integrações</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Configure aqui as credenciais dos serviços externos. Segredos não são
          exibidos; mostramos apenas se estão definidos. Alterações valem para as
          próximas operações, sem novo deploy.
        </p>

        <div className="card stack">
          <h3 style={{ margin: 0 }}>E-mail (SMTP)</h3>
          <p className="muted" style={{ marginTop: 0 }}>
            Envio de e-mails transacionais: recuperação de senha, convites e
            avisos. Funciona com qualquer provedor SMTP (ex.: Amazon SES). Sem
            isto configurado, nenhum e-mail é enviado.
          </p>
          {por(["SMTP_"]).map(campo)}
          <BotaoTestar alvo="email" rotulo="Testar conexão SMTP" />
        </div>

        <div className="card stack">
          <h3 style={{ margin: 0 }}>Inteligência Artificial</h3>
          <p className="muted" style={{ marginTop: 0 }}>
            Endpoint OpenAI-compatible para geração de atas, OCR e conversação.
          </p>
          {por(["AI_"]).map(campo)}
          <BotaoTestar alvo="ia" servico="CONVERSACAO" rotulo="Testar IA" />
        </div>

        <div className="card stack">
          <h3 style={{ margin: 0 }}>Microsoft Graph (OneDrive)</h3>
          <p className="muted" style={{ marginTop: 0 }}>
            Acesso ao OneDrive para ingestão das fontes. Sem isto, a ingestão
            fica indisponível.
          </p>
          {por(["GRAPH_"]).map(campo)}
          <BotaoTestar alvo="graph" rotulo="Testar conexão Graph" />
        </div>

        <div className="card stack">
          <h3 style={{ margin: 0 }}>Login com Google (opcional)</h3>
          <p className="muted" style={{ marginTop: 0 }}>
            Permite o botão “Entrar com Google”. Sem isto, o login por e-mail e
            senha segue normal.
          </p>
          {por(["GOOGLE_"]).map(campo)}
        </div>
      </section>
    </div>
  );
}
