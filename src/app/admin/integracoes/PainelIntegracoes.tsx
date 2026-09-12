"use client";

import { useEffect, useState } from "react";

interface EstadoCredencial {
  chave: string;
  secreta: boolean;
  definido: boolean;
  valor?: string;
}
interface ModeloIA {
  servico: string;
  fornecedor: string | null;
  modelo: string | null;
  versaoPrompt: string | null;
}

const GRUPOS: { titulo: string; prefixos: string[] }[] = [
  { titulo: "IA (OpenAI-compatible)", prefixos: ["AI_"] },
  { titulo: "E-mail (SMTP)", prefixos: ["SMTP_"] },
  { titulo: "Google OAuth", prefixos: ["GOOGLE_"] },
  { titulo: "Microsoft Graph (OneDrive)", prefixos: ["GRAPH_"] },
];

const ROTULO_CHAVE: Record<string, string> = {
  AI_BASE_URL: "Base URL",
  AI_API_KEY: "API Key",
  AI_MODEL: "Modelo padrão",
  SMTP_HOST: "Host",
  SMTP_PORT: "Porta",
  SMTP_SECURE: "TLS (true/false)",
  SMTP_USER: "Usuário",
  SMTP_PASS: "Senha",
  SMTP_FROM_EMAIL: "Remetente (e-mail)",
  SMTP_FROM_NAME: "Remetente (nome)",
  GOOGLE_CLIENT_ID: "Client ID",
  GOOGLE_CLIENT_SECRET: "Client Secret",
  GRAPH_TENANT_ID: "Tenant ID",
  GRAPH_CLIENT_ID: "Client ID",
  GRAPH_CLIENT_SECRET: "Client Secret",
  GRAPH_DRIVE_ID: "Drive ID",
};

export function PainelIntegracoes() {
  const [creds, setCreds] = useState<EstadoCredencial[]>([]);
  const [modelos, setModelos] = useState<ModeloIA[]>([]);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [modeloEdit, setModeloEdit] = useState<Record<string, ModeloIA>>({});
  const [carregando, setCarregando] = useState(true);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(
    null,
  );
  const [teste, setTeste] = useState<Record<string, string>>({});

  async function carregar() {
    setCarregando(true);
    const r = await fetch("/api/admin/integracoes");
    if (r.ok) {
      const d = await r.json();
      setCreds(d.credenciais);
      setModelos(d.modelos);
      const mv: Record<string, string> = {};
      for (const c of d.credenciais as EstadoCredencial[]) {
        if (!c.secreta) mv[c.chave] = c.valor ?? "";
      }
      setValores(mv);
      const me: Record<string, ModeloIA> = {};
      for (const m of d.modelos as ModeloIA[]) me[m.servico] = { ...m };
      setModeloEdit(me);
    }
    setCarregando(false);
  }

  useEffect(() => {
    void carregar();
  }, []);

  async function salvar() {
    setMsg(null);
    const r = await fetch("/api/admin/integracoes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        credenciais: valores,
        modelos: Object.values(modeloEdit),
      }),
    });
    if (r.ok) {
      setMsg({ tipo: "ok", texto: "Configurações salvas." });
      await carregar();
    } else {
      const d = await r.json().catch(() => ({}));
      setMsg({ tipo: "erro", texto: d.erro ?? "Falha ao salvar." });
    }
  }

  async function testar(alvo: "email" | "ia" | "graph", servico?: string) {
    const chave = servico ? `ia:${servico}` : alvo;
    setTeste((t) => ({ ...t, [chave]: "testando..." }));
    const r = await fetch("/api/admin/integracoes/testar", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ alvo, servico }),
    });
    const d = await r.json().catch(() => ({ ok: false, detalhe: "erro" }));
    setTeste((t) => ({
      ...t,
      [chave]: (d.ok ? "✓ " : "✗ ") + (d.detalhe ?? ""),
    }));
  }

  if (carregando) return <p className="muted">Carregando...</p>;

  return (
    <div className="stack">
      {msg && <p className={msg.tipo === "ok" ? "ok" : "error"}>{msg.texto}</p>}

      {GRUPOS.map((grupo) => {
        const doGrupo = creds.filter((c) =>
          grupo.prefixos.some((p) => c.chave.startsWith(p)),
        );
        if (doGrupo.length === 0) return null;
        const ehEmail = grupo.prefixos.includes("SMTP_");
        const ehIA = grupo.prefixos.includes("AI_");
        const ehGraph = grupo.prefixos.includes("GRAPH_");
        return (
          <div key={grupo.titulo} className="card stack">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h2 style={{ margin: 0 }}>{grupo.titulo}</h2>
              {ehEmail && (
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => testar("email")}
                >
                  Testar conexão
                </button>
              )}
              {ehGraph && (
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => testar("graph")}
                >
                  Testar conexão
                </button>
              )}
            </div>
            {ehEmail && teste["email"] && (
              <p className="muted">{teste["email"]}</p>
            )}
            {ehGraph && teste["graph"] && (
              <p className="muted">{teste["graph"]}</p>
            )}
            {ehIA && teste["ia:CONVERSACAO"] && (
              <p className="muted">{teste["ia:CONVERSACAO"]}</p>
            )}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: "1rem",
              }}
            >
              {doGrupo.map((c) => (
                <div className="field" key={c.chave} style={{ marginBottom: 0 }}>
                  <label htmlFor={c.chave}>
                    {ROTULO_CHAVE[c.chave] ?? c.chave}{" "}
                    {c.secreta && (
                      <span
                        className={`badge ${c.definido ? "ok" : "off"}`}
                        style={{ marginLeft: 4 }}
                      >
                        {c.definido ? "definido" : "vazio"}
                      </span>
                    )}
                  </label>
                  {c.secreta ? (
                    <input
                      id={c.chave}
                      type="password"
                      placeholder={
                        c.definido ? "•••• (deixe em branco para manter)" : ""
                      }
                      value={valores[c.chave] ?? ""}
                      onChange={(e) =>
                        setValores((v) => ({ ...v, [c.chave]: e.target.value }))
                      }
                    />
                  ) : (
                    <input
                      id={c.chave}
                      value={valores[c.chave] ?? ""}
                      onChange={(e) =>
                        setValores((v) => ({ ...v, [c.chave]: e.target.value }))
                      }
                    />
                  )}
                </div>
              ))}
            </div>
            {ehIA && (
              <button
                className="btn secondary"
                type="button"
                onClick={() => testar("ia", "CONVERSACAO")}
                style={{ alignSelf: "flex-start" }}
              >
                Testar IA
              </button>
            )}
          </div>
        );
      })}

      <div className="card stack">
        <h2 style={{ margin: 0 }}>Modelos de IA por serviço</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Serviços sem fornecedor/modelo ficam desativados até a configuração.
        </p>
        <table>
          <thead>
            <tr>
              <th>Serviço</th>
              <th>Fornecedor</th>
              <th>Modelo</th>
              <th>Versão do prompt</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {modelos.map((m) => {
              const ed = modeloEdit[m.servico] ?? m;
              const configurado = Boolean(ed.fornecedor && ed.modelo);
              return (
                <tr key={m.servico}>
                  <td>
                    <strong>{m.servico}</strong>
                  </td>
                  <td>
                    <input
                      placeholder="openai, groq..."
                      value={ed.fornecedor ?? ""}
                      onChange={(e) =>
                        setModeloEdit((s) => ({
                          ...s,
                          [m.servico]: { ...ed, fornecedor: e.target.value },
                        }))
                      }
                    />
                  </td>
                  <td>
                    <input
                      placeholder="gpt-4o-mini..."
                      value={ed.modelo ?? ""}
                      onChange={(e) =>
                        setModeloEdit((s) => ({
                          ...s,
                          [m.servico]: { ...ed, modelo: e.target.value },
                        }))
                      }
                    />
                  </td>
                  <td>
                    <input
                      placeholder="v1"
                      value={ed.versaoPrompt ?? ""}
                      onChange={(e) =>
                        setModeloEdit((s) => ({
                          ...s,
                          [m.servico]: { ...ed, versaoPrompt: e.target.value },
                        }))
                      }
                    />
                  </td>
                  <td>
                    <span className={`badge ${configurado ? "ok" : "off"}`}>
                      {configurado ? "ativo" : "desativado"}
                    </span>
                  </td>
                  <td>
                    <button
                      className="btn secondary"
                      type="button"
                      style={{ fontSize: "0.8rem" }}
                      onClick={() => testar("ia", m.servico)}
                    >
                      Testar
                    </button>
                    {teste[`ia:${m.servico}`] && (
                      <div className="muted" style={{ fontSize: "0.75rem" }}>
                        {teste[`ia:${m.servico}`]}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="row">
        <button className="btn" type="button" onClick={salvar}>
          Salvar tudo
        </button>
        <button className="btn secondary" type="button" onClick={carregar}>
          Recarregar
        </button>
      </div>
    </div>
  );
}
