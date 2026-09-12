import { requirePermissao } from "@/auth/guard";
import { listarFontes, getRaiz } from "@/dominio/fontes-repo";
import { graphConfigurado } from "@/dominio/graph/cliente";
import {
  definirRaizAction,
  criarFonteAction,
  alternarFonteAction,
  removerFonteAction,
} from "./actions";

export const dynamic = "force-dynamic";

export default async function FontesPage() {
  await requirePermissao("FONTES", "L");
  const [fontes, raiz, graphOk] = await Promise.all([
    listarFontes(),
    getRaiz(),
    graphConfigurado(),
  ]);

  return (
    <div className="stack">
      <h1>Fontes</h1>

      {!graphOk && (
        <div className="card">
          <p className="error" style={{ margin: 0 }}>
            Microsoft Graph não configurado. A ingestão fica indisponível até
            configurar as credenciais GRAPH_* em{" "}
            <a href="/admin/integracoes">Integrações</a>.
          </p>
        </div>
      )}

      <form className="card stack" action={definirRaizAction}>
        <h2 style={{ margin: 0 }}>Raiz da base (OneDrive / pasta local)</h2>
        <p className="muted" style={{ margin: 0 }}>
          Caminho onde a base MD é gravada (atas/, espelhos/, _indices/,
          _versoes/). No ambiente do usuário, aponta para a pasta sincronizada
          do OneDrive.
        </p>
        <div className="row" style={{ alignItems: "flex-end" }}>
          <div className="field" style={{ flex: 1, marginBottom: 0 }}>
            <label htmlFor="raiz">Caminho-raiz</label>
            <input
              id="raiz"
              name="raiz"
              defaultValue={raiz ?? ""}
              placeholder="/Users/você/OneDrive/SegundoCerebro"
              required
            />
          </div>
          <button className="btn" type="submit">
            Salvar raiz
          </button>
        </div>
      </form>

      <form className="card stack" action={criarFonteAction}>
        <h2 style={{ margin: 0 }}>Nova fonte</h2>
        <div className="row" style={{ alignItems: "flex-end" }}>
          <div className="field" style={{ flex: 1, marginBottom: 0 }}>
            <label htmlFor="nome">Nome</label>
            <input id="nome" name="nome" required />
          </div>
          <div className="field" style={{ flex: 2, marginBottom: 0 }}>
            <label htmlFor="caminho">
              Caminho de origem (relativo à raiz do drive)
            </label>
            <input
              id="caminho"
              name="caminho"
              placeholder="Documentos/Reunioes"
              required
            />
          </div>
          <button className="btn" type="submit">
            Adicionar
          </button>
        </div>
      </form>

      <div className="card">
        <h2>Fontes monitoradas</h2>
        <table>
          <thead>
            <tr>
              <th>Nome</th>
              <th>Origem</th>
              <th>Espelho</th>
              <th>Estado</th>
              <th>Última sync</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {fontes.length === 0 && (
              <tr>
                <td colSpan={6} className="muted">
                  Nenhuma fonte cadastrada.
                </td>
              </tr>
            )}
            {fontes.map((f) => (
              <tr key={f.id}>
                <td>{f.nome}</td>
                <td className="muted">{f.caminhoOrigem}</td>
                <td className="muted">espelhos/{f.subpastaEspelho}</td>
                <td>
                  <span className={`badge ${f.ativa ? "ok" : "off"}`}>
                    {f.ativa ? "ativa" : "inativa"}
                  </span>
                  {f.ultimoErro && (
                    <div className="error" style={{ fontSize: "0.75rem" }}>
                      {f.ultimoErro}
                    </div>
                  )}
                </td>
                <td className="muted">
                  {f.ultimaSyncEm
                    ? new Date(f.ultimaSyncEm).toLocaleString("pt-BR")
                    : "—"}
                </td>
                <td>
                  <div className="row">
                    <form action={alternarFonteAction}>
                      <input type="hidden" name="id" value={f.id} />
                      <input
                        type="hidden"
                        name="ativa"
                        value={(!f.ativa).toString()}
                      />
                      <button
                        className="btn secondary"
                        style={{ fontSize: "0.8rem" }}
                        type="submit"
                      >
                        {f.ativa ? "Desativar" : "Ativar"}
                      </button>
                    </form>
                    <form action={removerFonteAction}>
                      <input type="hidden" name="id" value={f.id} />
                      <button
                        className="btn danger"
                        style={{ fontSize: "0.8rem" }}
                        type="submit"
                      >
                        Remover
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
