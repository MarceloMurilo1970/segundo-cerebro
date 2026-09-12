import { requirePermissao } from "@/auth/guard";
import { listarUsuarios } from "@/auth/usuarios-repo";
import { ADM_MASTER_EMAIL, type Papel } from "@/auth/tipos";
import { pode } from "@/auth/rbac";
import { FormCriar } from "./FormCriar";
import { alterarPapelAction, alterarStatusAction } from "./actions";

export const dynamic = "force-dynamic";

const PAPEIS_GERENCIAVEIS: Papel[] = ["ADM", "USUARIO"];

function dataBR(d: Date | null): string {
  return d ? new Date(d).toLocaleDateString("pt-BR") : "—";
}

export default async function UsuariosPage() {
  const sessao = await requirePermissao("USUARIOS", "L");
  const usuarios = await listarUsuarios();
  const podeGerenciar = pode(sessao.usuario.papeis, "USUARIOS", "A");
  const podeCriar = pode(sessao.usuario.papeis, "USUARIOS", "C");

  return (
    <div className="stack">
      <h1>Usuários</h1>

      {podeCriar && <FormCriar />}

      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Nome</th>
              <th>E-mail</th>
              <th>Papéis</th>
              <th>Status</th>
              <th>Último acesso</th>
              {podeGerenciar && <th>Ações</th>}
            </tr>
          </thead>
          <tbody>
            {usuarios.map((u) => {
              const ehMaster = u.email === ADM_MASTER_EMAIL;
              return (
                <tr key={u.id}>
                  <td>
                    {u.nome}
                    {u.precisaDefinirSenha && (
                      <span className="badge off" style={{ marginLeft: 6 }}>
                        senha pendente
                      </span>
                    )}
                  </td>
                  <td>{u.email}</td>
                  <td>
                    <div className="row">
                      {u.papeis.length === 0 && (
                        <span className="muted">—</span>
                      )}
                      {u.papeis.map((p) => (
                        <span key={p} className="badge">
                          {p}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td>
                    <span
                      className={`badge ${u.status === "ATIVO" ? "ok" : "off"}`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="muted">{dataBR(u.ultimoAcessoEm)}</td>
                  {podeGerenciar && (
                    <td>
                      {ehMaster ? (
                        <span className="muted">ADM Master (protegido)</span>
                      ) : (
                        <div className="stack" style={{ gap: "0.4rem" }}>
                          <div className="row">
                            {PAPEIS_GERENCIAVEIS.map((p) => {
                              const tem = u.papeis.includes(p);
                              return (
                                <form key={p} action={alterarPapelAction}>
                                  <input
                                    type="hidden"
                                    name="usuarioId"
                                    value={u.id}
                                  />
                                  <input type="hidden" name="papel" value={p} />
                                  <input
                                    type="hidden"
                                    name="operacao"
                                    value={tem ? "revogar" : "conceder"}
                                  />
                                  <button
                                    className="btn secondary"
                                    style={{ fontSize: "0.8rem" }}
                                    type="submit"
                                  >
                                    {tem ? `− ${p}` : `+ ${p}`}
                                  </button>
                                </form>
                              );
                            })}
                          </div>
                          <form action={alterarStatusAction}>
                            <input
                              type="hidden"
                              name="usuarioId"
                              value={u.id}
                            />
                            <input
                              type="hidden"
                              name="status"
                              value={u.status === "ATIVO" ? "SUSPENSO" : "ATIVO"}
                            />
                            <button
                              className={`btn ${u.status === "ATIVO" ? "danger" : "secondary"}`}
                              style={{ fontSize: "0.8rem" }}
                              type="submit"
                            >
                              {u.status === "ATIVO" ? "Suspender" : "Reativar"}
                            </button>
                          </form>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
