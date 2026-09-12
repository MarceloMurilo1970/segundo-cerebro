"use client";

import { useActionState } from "react";
import { criarUsuarioAction, type EstadoForm } from "./actions";

const estadoInicial: EstadoForm = {};

export function FormCriar() {
  const [estado, formAction, pendente] = useActionState(
    criarUsuarioAction,
    estadoInicial,
  );

  return (
    <form className="card stack" action={formAction}>
      <h2 style={{ marginBottom: 0 }}>Novo usuário</h2>
      {estado.erro && <p className="error">{estado.erro}</p>}
      {estado.ok && <p className="ok">{estado.ok}</p>}
      {estado.link && (
        <p className="muted" style={{ wordBreak: "break-all" }}>
          Link de definição de senha:{" "}
          <a href={estado.link}>{estado.link}</a>
        </p>
      )}
      <div className="row" style={{ alignItems: "flex-end" }}>
        <div className="field" style={{ flex: 1, marginBottom: 0 }}>
          <label htmlFor="nome">Nome</label>
          <input id="nome" name="nome" required />
        </div>
        <div className="field" style={{ flex: 1, marginBottom: 0 }}>
          <label htmlFor="email">E-mail</label>
          <input id="email" name="email" type="email" required />
        </div>
        <button className="btn" type="submit" disabled={pendente}>
          {pendente ? "Criando..." : "Criar e convidar"}
        </button>
      </div>
    </form>
  );
}
