import Link from "next/link";
import { requirePermissao } from "@/auth/guard";
import { pode } from "@/auth/rbac";
import { getRaiz } from "@/dominio/fontes-repo";
import { listarBase, lerMd } from "@/dominio/base-store";
import { gerarIndicesAction, backupAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function BasePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sessao = await requirePermissao("BASE", "L");
  const { q } = await searchParams;
  const termo = (q ?? "").trim().toLowerCase();
  const podeAdmin = pode(sessao.usuario.papeis, "BASE", "A");

  const raiz = await getRaiz();
  if (!raiz) {
    return (
      <div className="stack">
        <h1>Base (MD)</h1>
        <div className="card">
          <p className="error" style={{ margin: 0 }}>
            Raiz da base não configurada. Defina em{" "}
            <Link href="/admin/fontes">Fontes</Link>.
          </p>
        </div>
      </div>
    );
  }

  const arquivos = await listarBase();

  // Busca simples por nome e conteúdo (quando há termo).
  let resultados = arquivos;
  if (termo) {
    const comConteudo = await Promise.all(
      arquivos.map(async (a) => {
        if (a.caminhoRelativo.toLowerCase().includes(termo)) return a;
        const md = await lerMd(a.caminhoRelativo);
        return md && md.toLowerCase().includes(termo) ? a : null;
      }),
    );
    resultados = comConteudo.filter((a): a is NonNullable<typeof a> => a !== null);
  }

  return (
    <div className="stack">
      <h1>Base (MD)</h1>

      <div className="row" style={{ justifyContent: "space-between" }}>
        <form className="row" style={{ flex: 1, maxWidth: 500 }}>
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Buscar por nome ou conteúdo..."
          />
          <button className="btn" type="submit">
            Buscar
          </button>
        </form>
        {podeAdmin && (
          <div className="row">
            <form action={gerarIndicesAction}>
              <button className="btn secondary" type="submit">
                Gerar índices (MOC)
              </button>
            </form>
            <form action={backupAction}>
              <button className="btn secondary" type="submit">
                Backup Git
              </button>
            </form>
          </div>
        )}
      </div>

      <div className="card">
        <p className="muted" style={{ marginTop: 0 }}>
          {resultados.length} de {arquivos.length} arquivo(s)
          {termo ? ` para "${termo}"` : ""}. Raiz: {raiz}
        </p>
        <table>
          <thead>
            <tr>
              <th>Arquivo</th>
              <th>Tamanho</th>
              <th>Modificado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {resultados.length === 0 && (
              <tr>
                <td colSpan={4} className="muted">
                  Nenhum arquivo encontrado.
                </td>
              </tr>
            )}
            {resultados.map((a) => (
              <tr key={a.caminhoRelativo}>
                <td>
                  <Link
                    href={`/admin/base/ver?arquivo=${encodeURIComponent(a.caminhoRelativo)}`}
                  >
                    {a.caminhoRelativo}
                  </Link>
                </td>
                <td className="muted">{(a.tamanho / 1024).toFixed(1)} KB</td>
                <td className="muted">
                  {new Date(a.modificadoEm).toLocaleString("pt-BR")}
                </td>
                <td>
                  <Link
                    href={`/admin/base/ver?arquivo=${encodeURIComponent(a.caminhoRelativo)}`}
                  >
                    abrir
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
