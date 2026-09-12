import { redirect } from "next/navigation";
import { buscarUsuarioPorEmail } from "@/auth/usuarios-repo";
import { criarTokenSenha } from "@/auth/tokens-senha";
import { enviarLinkRecuperacao } from "@/email/mensagens";

export const dynamic = "force-dynamic";

async function recuperarAction(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim();

  // Não revela se o e-mail existe: sempre segue para a tela de "enviado".
  const usuario = await buscarUsuarioPorEmail(email);
  if (usuario && usuario.status !== "SUSPENSO") {
    const tipo = usuario.precisaDefinirSenha ? "DEFINICAO" : "RECUPERACAO";
    const token = await criarTokenSenha(usuario.id, tipo);
    // Envio best-effort: se o e-mail não estiver configurado, não quebra o fluxo.
    await enviarLinkRecuperacao(usuario.email, token, tipo).catch((e) => {
      console.error("[recuperar] falha ao enviar e-mail:", e);
    });
  }

  redirect("/recuperar?enviado=1");
}

export default async function RecuperarPage({
  searchParams,
}: {
  searchParams: Promise<{ enviado?: string }>;
}) {
  const { enviado } = await searchParams;

  return (
    <main className="container" style={{ maxWidth: 420, marginTop: "6vh" }}>
      <h1>Recuperar senha</h1>
      {enviado ? (
        <div className="card stack">
          <p className="ok">
            Se houver uma conta com esse e-mail, enviamos um link para definir
            uma nova senha.
          </p>
          <p className="muted">
            Não recebeu? Verifique o spam ou procure um administrador. Em
            ambientes sem e-mail configurado, o link aparece no log do servidor.
          </p>
          <a className="btn secondary" href="/login">
            Voltar ao login
          </a>
        </div>
      ) : (
        <form className="card stack" action={recuperarAction}>
          <p className="muted">
            Informe seu e-mail. Enviaremos um link para definir uma nova senha.
          </p>
          <div className="field">
            <label htmlFor="email">E-mail</label>
            <input id="email" name="email" type="email" required autoFocus />
          </div>
          <button className="btn" type="submit">
            Enviar link
          </button>
        </form>
      )}
    </main>
  );
}
