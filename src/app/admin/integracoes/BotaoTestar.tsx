"use client";

import { useState } from "react";

export function BotaoTestar({
  alvo,
  servico,
  rotulo,
}: {
  alvo: "email" | "ia" | "graph";
  servico?: string;
  rotulo: string;
}) {
  const [estado, setEstado] = useState<"idle" | "testando" | "ok" | "erro">(
    "idle",
  );
  const [detalhe, setDetalhe] = useState("");

  async function testar() {
    setEstado("testando");
    setDetalhe("");
    try {
      const r = await fetch("/api/admin/integracoes/testar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ alvo, servico }),
      });
      const d = await r.json().catch(() => ({ ok: false, detalhe: "erro" }));
      setEstado(d.ok ? "ok" : "erro");
      setDetalhe(d.detalhe ?? "");
    } catch {
      setEstado("erro");
      setDetalhe("falha de rede");
    }
  }

  return (
    <div className="stack" style={{ gap: "0.3rem" }}>
      <button
        className="btn secondary"
        type="button"
        onClick={testar}
        disabled={estado === "testando"}
        style={{ alignSelf: "flex-start" }}
      >
        {estado === "testando" ? "Testando..." : rotulo}
      </button>
      {detalhe && (
        <div
          className={estado === "ok" ? "ok" : "error"}
          style={{ fontSize: "0.78rem" }}
        >
          {estado === "ok" ? "✓ " : "✗ "}
          {detalhe}
        </div>
      )}
    </div>
  );
}
