"use client";

import { useState } from "react";

export interface CampoProps {
  chave: string;
  rotulo: string;
  descricao?: string;
  placeholder?: string;
  secreta: boolean;
  definido: boolean;
  valorInicial?: string;
}

/**
 * Campo de credencial no padrão PRIME: rótulo, selo "definido", input com
 * placeholder de exemplo, e botão "Salvar" INDIVIDUAL. Segredo mostra
 * "•••• (definido — digite para substituir)" e nunca expõe o valor.
 */
export function CampoCredencial(props: CampoProps) {
  const [valor, setValor] = useState(props.valorInicial ?? "");
  const [estado, setEstado] = useState<"idle" | "salvando" | "ok" | "erro">(
    "idle",
  );
  const [definido, setDefinido] = useState(props.definido);
  const [msg, setMsg] = useState("");

  async function salvar() {
    setEstado("salvando");
    setMsg("");
    try {
      const r = await fetch("/api/admin/integracoes", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chave: props.chave, valor }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.ok) {
        setEstado("ok");
        if (d.alterado) setDefinido(true);
        // Limpa o campo de segredo após salvar (não guardamos em tela).
        if (props.secreta) setValor("");
        setMsg(d.mantido ? "mantido" : "salvo");
        setTimeout(() => setEstado("idle"), 2000);
      } else {
        setEstado("erro");
        setMsg(d.erro ?? "falha");
      }
    } catch {
      setEstado("erro");
      setMsg("falha de rede");
    }
  }

  return (
    <div className="field" style={{ marginBottom: "1.1rem" }}>
      <label htmlFor={props.chave}>
        {props.rotulo}{" "}
        <span
          className={`badge ${definido ? "ok" : "off"}`}
          style={{ marginLeft: 4 }}
        >
          {definido ? "definido" : "vazio"}
        </span>
      </label>
      {props.descricao && (
        <div className="muted" style={{ fontSize: "0.78rem", marginBottom: 4 }}>
          {props.descricao}
        </div>
      )}
      <div className="row" style={{ gap: "0.5rem" }}>
        <input
          id={props.chave}
          type={props.secreta ? "password" : "text"}
          placeholder={
            props.secreta && definido
              ? "•••••••• (definido — digite para substituir)"
              : props.placeholder
          }
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          style={{ flex: 1 }}
        />
        <button
          className="btn"
          type="button"
          onClick={salvar}
          disabled={estado === "salvando"}
        >
          {estado === "salvando" ? "..." : "Salvar"}
        </button>
      </div>
      {estado === "ok" && (
        <div className="ok" style={{ fontSize: "0.78rem", marginTop: 4 }}>
          {msg === "mantido" ? "Valor mantido." : "Salvo."}
        </div>
      )}
      {estado === "erro" && (
        <div className="error" style={{ fontSize: "0.78rem", marginTop: 4 }}>
          {msg}
        </div>
      )}
    </div>
  );
}
