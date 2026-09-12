import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessaoAtual } from "@/auth/sessao";

export const dynamic = "force-dynamic";

const MENSAGENS: Record<string, string> = {
  credenciais: "E-mail ou senha inválidos.",
  suspenso: "Esta conta está suspensa. Procure um administrador.",
  precisa_definir_senha:
    "Você ainda não definiu sua senha. Use o link de definição enviado por e-mail, ou solicite a recuperação abaixo.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  const sessao = await getSessaoAtual();
  if (sessao) redirect("/admin");

  const { erro } = await searchParams;
  const mensagem = erro ? MENSAGENS[erro] ?? "Não foi possível entrar." : null;

  return (
    <main
      className="container"
      style={{ maxWidth: 420, marginTop: "6vh" }}
    >
      <h1>Segundo Cérebro</h1>
      <form className="card stack" action="/api/auth/login" method="post">
        <h2 style={{ marginBottom: 0 }}>Entrar</h2>
        {mensagem && <p className="error">{mensagem}</p>}
        <div className="field">
          <label htmlFor="email">E-mail</label>
          <input id="email" name="email" type="email" required autoFocus />
        </div>
        <div className="field">
          <label htmlFor="senha">Senha</label>
          <input id="senha" name="senha" type="password" required />
        </div>
        <button className="btn" type="submit">
          Entrar
        </button>
        <p className="muted" style={{ fontSize: "0.85rem" }}>
          <Link href="/recuperar">Esqueci minha senha</Link>
        </p>
      </form>
    </main>
  );
}
