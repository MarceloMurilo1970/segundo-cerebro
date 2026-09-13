"use client";

import { useState } from "react";

export interface ModeloIAView {
  servico: string;
  fornecedor: string | null;
  modelo: string | null;
  versaoPrompt: string | null;
}

/**
 * Card de um serviço de IA no padrão PRIME:
 * - "Ativo: fornecedor modelo · prompt vX"
 * - métricas do período (latência p95, taxa de falha, chamadas, custo) —
 *   exibidas como "—" até a telemetria ser implementada (etapa futura).
 * - bloco "Trocar fornecedor/modelo ativo" com "Aplicar com confirmação".
 */
export function ServicoIA({ inicial }: { inicial: ModeloIAView }) {
  const [modelo, setModelo] = useState<ModeloIAView>(inicial);
  const [forn, setForn] = useState(inicial.fornecedor ?? "openai-compat");
  const [mod, setMod] = useState(inicial.modelo ?? "");
  const [estado, setEstado] = useState<"idle" | "aplicando" | "ok" | "erro">(
    "idle",
  );
  const [msg, setMsg] = useState("");

  const configurado = Boolean(modelo.fornecedor && modelo.modelo);

  async function aplicar() {
    if (!forn.trim() || !mod.trim()) {
      setEstado("erro");
      setMsg("Informe fornecedor e modelo.");
      return;
    }
    const ok = window.confirm(
      `Trocar o modelo ativo de ${modelo.servico} para "${forn} / ${mod}"?\n\nA troca vale para as próximas operações e será registrada na auditoria.`,
    );
    if (!ok) return;

    setEstado("aplicando");
    setMsg("");
    try {
      const r = await fetch("/api/admin/integracoes/modelo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          servico: modelo.servico,
          fornecedor: forn,
          modelo: mod,
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.ok) {
        setModelo(d.modelo);
        setEstado("ok");
        setMsg("Modelo ativo atualizado.");
        setTimeout(() => setEstado("idle"), 2500);
      } else {
        setEstado("erro");
        setMsg(d.erro ?? "Falha ao aplicar.");
      }
    } catch {
      setEstado("erro");
      setMsg("falha de rede");
    }
  }

  return (
    <div className="card stack" style={{ gap: "0.6rem" }}>
      <h3 style={{ margin: 0 }}>{modelo.servico}</h3>
      <div>
        {configurado ? (
          <span>
            <strong>Ativo:</strong> {modelo.fornecedor} {modelo.modelo}
            {modelo.versaoPrompt ? ` · prompt ${modelo.versaoPrompt}` : ""}
          </span>
        ) : (
          <span className="muted">
            Não configurado — serviço desativado até definir fornecedor/modelo.
          </span>
        )}
      </div>

      <div className="muted" style={{ fontSize: "0.8rem" }}>
        Latência p95: — · Taxa de falha: — · Chamadas: 0 · Custo do período: —
        <span style={{ fontStyle: "italic" }}>
          {"  "}(métricas disponíveis após o serviço entrar em uso)
        </span>
      </div>

      <details>
        <summary style={{ cursor: "pointer", color: "var(--accent)" }}>
          Trocar fornecedor/modelo ativo
        </summary>
        <div className="stack" style={{ marginTop: "0.6rem" }}>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Fornecedor</label>
            <input
              value={forn}
              onChange={(e) => setForn(e.target.value)}
              placeholder="openai-compat"
            />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Modelo</label>
            <input
              value={mod}
              onChange={(e) => setMod(e.target.value)}
              placeholder="meta.llama-4-maverick-... / gpt-4o-mini"
            />
          </div>
          <button
            className="btn"
            type="button"
            onClick={aplicar}
            disabled={estado === "aplicando"}
            style={{ alignSelf: "flex-start" }}
          >
            {estado === "aplicando" ? "Aplicando..." : "Aplicar com confirmação"}
          </button>
          {estado === "ok" && <div className="ok">{msg}</div>}
          {estado === "erro" && <div className="error">{msg}</div>}
        </div>
      </details>
    </div>
  );
}
