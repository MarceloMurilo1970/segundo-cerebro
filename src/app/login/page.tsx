import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getSessaoAtual } from "@/auth/sessao";
import { autenticar } from "@/auth/login";

export const dynamic = "force-dynamic";

async function loginAction(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim();
  const senha = String(formData.get("senha") ?? "");

  const hdrs = await headers();
  const resultado = await autenticar(email, senha, {
    userAgent: hdrs.get("user-agent") ?? undefined,
    ip: hdrs.get("x-forwarded-for") ?? undefined,
  });

  if (resultado.ok) {
    redirect("/admin");
  }

  const params = new URLSearchParams({ erro: resultado.motivo });
  redirect(`/login?${params.toString()}`);
}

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
      <form className="card stack" action={loginAction}>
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
