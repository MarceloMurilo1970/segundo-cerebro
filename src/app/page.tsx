import Link from "next/link";
import { getSessaoAtual } from "@/auth/sessao";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const sessao = await getSessaoAtual();

  return (
    <main className="container stack">
      <h1>Segundo Cérebro</h1>
      <p className="muted">
        Base de conhecimento pessoal em Markdown, com ingestão de documentos,
        geração de atas e busca.
      </p>

      <div className="card stack">
        {sessao ? (
          <>
            <p>
              Você está logado como <strong>{sessao.usuario.nome}</strong> (
              {sessao.usuario.email}).
            </p>
            <div className="row">
              <Link className="btn" href="/admin">
                Ir para a Administração
              </Link>
              <form action="/logout" method="post">
                <button className="btn secondary" type="submit">
                  Sair
                </button>
              </form>
            </div>
          </>
        ) : (
          <>
            <p>Faça login para acessar a área administrativa.</p>
            <Link className="btn" href="/login">
              Entrar
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
