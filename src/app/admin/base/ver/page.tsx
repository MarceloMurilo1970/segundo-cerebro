import Link from "next/link";
import { requirePermissao } from "@/auth/guard";
import { pode } from "@/auth/rbac";
import { lerMd } from "@/dominio/base-store";
import { salvarMdAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function VerArquivoPage({
  searchParams,
}: {
  searchParams: Promise<{ arquivo?: string; salvo?: string }>;
}) {
  const sessao = await requirePermissao("BASE", "L");
  const { arquivo } = await searchParams;

  // anti path-traversal
  if (!arquivo || arquivo.includes("..") || !arquivo.endsWith(".md")) {
    return (
      <div className="stack">
        <h1>Arquivo</h1>
        <p className="error">Caminho inválido.</p>
      </div>
    );
  }

  const conteudo = await lerMd(arquivo);
  const podeEditar = pode(sessao.usuario.papeis, "BASE", "E");

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1 style={{ margin: 0 }}>{arquivo}</h1>
        <Link className="btn secondary" href="/admin/base">
          ← Voltar
        </Link>
      </div>

      {conteudo == null ? (
        <p className="error">Arquivo não encontrado.</p>
      ) : podeEditar ? (
        <form className="card stack" action={salvarMdAction}>
          <input type="hidden" name="arquivo" value={arquivo} />
          <textarea
            name="conteudo"
            defaultValue={conteudo}
            rows={28}
            style={{ fontFamily: "ui-monospace, monospace", fontSize: "0.85rem" }}
          />
          <div className="row">
            <button className="btn" type="submit">
              Salvar (versiona o anterior)
            </button>
          </div>
        </form>
      ) : (
        <pre
          className="card"
          style={{ whiteSpace: "pre-wrap", overflow: "auto" }}
        >
          {conteudo}
        </pre>
      )}
    </div>
  );
}
