"use client";

import { useActionState } from "react";
import { gerarAtaAction, type EstadoAta } from "./actions";

const inicial: EstadoAta = {};

export function FormAta() {
  const [estado, action, pendente] = useActionState(gerarAtaAction, inicial);
  return (
    <form className="card stack" action={action}>
      <h2 style={{ margin: 0 }}>Gerar ata a partir de transcrição</h2>
      {estado.erro && <p className="error">{estado.erro}</p>}
      {estado.ok && <p className="ok">{estado.ok}</p>}
      <div className="field">
        <label htmlFor="titulo">Título da reunião</label>
        <input id="titulo" name="titulo" required />
      </div>
      <div className="field">
        <label htmlFor="transcricao">Transcrição</label>
        <textarea id="transcricao" name="transcricao" rows={10} required />
      </div>
      <button className="btn" type="submit" disabled={pendente}>
        {pendente ? "Gerando..." : "Gerar ata"}
      </button>
    </form>
  );
}
