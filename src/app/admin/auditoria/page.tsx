import { requirePermissao } from "@/auth/guard";
import { listarAuditoria } from "@/auditoria/repo";

export const dynamic = "force-dynamic";

function dataHora(d: Date): string {
  return new Date(d).toLocaleString("pt-BR");
}

function resumoValor(v: unknown): string {
  if (v == null) return "";
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > 80 ? s.slice(0, 80) + "…" : s;
}

export default async function AuditoriaPage() {
  await requirePermissao("AUDITORIA", "L");
  const entradas = await listarAuditoria();

  return (
    <div className="stack">
      <h1>Auditoria</h1>
      <p className="muted">
        Registro somente-inserção das escritas administrativas. Valores de
        segredo nunca são gravados (apenas nomes de chave).
      </p>

      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Quando</th>
              <th>Autor</th>
              <th>Ação</th>
              <th>Área</th>
              <th>Entidade</th>
              <th>Detalhe</th>
              <th>Resultado</th>
            </tr>
          </thead>
          <tbody>
            {entradas.length === 0 && (
              <tr>
                <td colSpan={7} className="muted">
                  Nenhum registro ainda.
                </td>
              </tr>
            )}
            {entradas.map((e) => (
              <tr key={e.id}>
                <td className="muted" style={{ whiteSpace: "nowrap" }}>
                  {dataHora(e.criadoEm)}
                </td>
                <td>{e.autorEmail ?? "—"}</td>
                <td>
                  <strong>{e.acao}</strong>
                </td>
                <td>{e.area ?? "—"}</td>
                <td>
                  {e.entidade ?? "—"}
                  {e.entidadeId && (
                    <div className="muted" style={{ fontSize: "0.75rem" }}>
                      {e.entidadeId}
                    </div>
                  )}
                </td>
                <td className="muted" style={{ fontSize: "0.8rem" }}>
                  {resumoValor(e.valorNovo) || resumoValor(e.valorAnterior)}
                </td>
                <td>
                  {e.negada ? (
                    <span className="badge" style={{ color: "var(--danger)" }}>
                      negada
                    </span>
                  ) : (
                    <span className="badge ok">ok</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
