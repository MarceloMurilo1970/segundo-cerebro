import Link from "next/link";
import { requirePermissao } from "@/auth/guard";
import { listarAtas, listarPrompts } from "@/dominio/atas-repo";
import { iaConfigurada } from "@/config/modelos-ia";
import { pode } from "@/auth/rbac";
import { FormAta } from "./FormAta";
import { salvarPromptAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function AtasPage() {
  const sessao = await requirePermissao("ATAS", "L");
  const [atas, prompts, geracaoOk] = await Promise.all([
    listarAtas(),
    listarPrompts("GERACAO_ATA"),
    iaConfigurada("GERACAO_ATA"),
  ]);
  const podeCriar = pode(sessao.usuario.papeis, "ATAS", "C");
  const podeEditar = pode(sessao.usuario.papeis, "ATAS", "E");

  return (
    <div className="stack">
      <h1>Atas</h1>

      {!geracaoOk && (
        <div className="card">
          <p className="error" style={{ margin: 0 }}>
            Serviço GERACAO_ATA não configurado. Defina fornecedor/modelo em{" "}
            <Link href="/admin/integracoes">Integrações</Link> para gerar atas.
          </p>
        </div>
      )}

      {podeCriar && geracaoOk && <FormAta />}

      <div className="card">
        <h2>Atas geradas</h2>
        <table>
          <thead>
            <tr>
              <th>Título</th>
              <th>Arquivo</th>
              <th>Transcrição</th>
              <th>Prompt</th>
              <th>Quando</th>
            </tr>
          </thead>
          <tbody>
            {atas.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">
                  Nenhuma ata ainda.
                </td>
              </tr>
            )}
            {atas.map((a) => (
              <tr key={a.id}>
                <td>{a.titulo ?? "—"}</td>
                <td className="muted">
                  <Link href={`/admin/base/ver?arquivo=${encodeURIComponent(a.mdDestino)}`}>
                    {a.mdDestino}
                  </Link>
                </td>
                <td className="muted">
                  <Link
                    href={`/admin/base/ver?arquivo=${encodeURIComponent(a.transcricaoArquivo)}`}
                  >
                    ver transcrição
                  </Link>
                </td>
                <td className="muted">{a.promptVersao ?? "—"}</td>
                <td className="muted">
                  {new Date(a.criadoEm).toLocaleString("pt-BR")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {podeEditar && (
        <form className="card stack" action={salvarPromptAction}>
          <h2 style={{ margin: 0 }}>Prompt de geração (versionado)</h2>
          <p className="muted" style={{ margin: 0 }}>
            Cada ata registra a versão de prompt usada. Prompts existentes:{" "}
            {prompts.length === 0
              ? "nenhum (usa o padrão)"
              : prompts.map((p) => `${p.versao}${p.ativo ? " (ativo)" : ""}`).join(", ")}
            .
          </p>
          <div className="field">
            <label htmlFor="versao">Versão</label>
            <input id="versao" name="versao" placeholder="v1" required />
          </div>
          <div className="field">
            <label htmlFor="conteudo">Conteúdo do prompt</label>
            <textarea id="conteudo" name="conteudo" rows={6} required />
          </div>
          <label className="row" style={{ gap: "0.4rem" }}>
            <input type="checkbox" name="ativar" style={{ width: "auto" }} />
            Ativar esta versão
          </label>
          <button className="btn" type="submit">
            Salvar prompt
          </button>
        </form>
      )}
    </div>
  );
}
