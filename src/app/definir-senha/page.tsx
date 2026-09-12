import { redirect } from "next/navigation";
import {
  validarTokenSenha,
  marcarTokenUsado,
} from "@/auth/tokens-senha";
import { definirSenhaUsuario, buscarUsuarioPorId } from "@/auth/usuarios-repo";
import { hashSenha, validarForcaSenha } from "@/auth/senha";
import { registrarAuditoria } from "@/auditoria/registro";

export const dynamic = "force-dynamic";

async function definirAction(formData: FormData) {
  "use server";
  const token = String(formData.get("token") ?? "");
  const senha = String(formData.get("senha") ?? "");
  const confirma = String(formData.get("confirma") ?? "");

  const falhar = (motivo: string) =>
    redirect(
      `/definir-senha?token=${encodeURIComponent(token)}&erro=${motivo}`,
    );

  const alvo = await validarTokenSenha(token);
  if (!alvo) falhar("token");

  if (senha !== confirma) falhar("confirma");

  const fraca = validarForcaSenha(senha);
  if (fraca) falhar("fraca");

  // alvo é garantidamente não-nulo aqui (falhar() faz redirect/throw).
  const { tokenId, usuarioId } = alvo!;
  const hash = await hashSenha(senha);
  await definirSenhaUsuario(usuarioId, hash);
  await marcarTokenUsado(tokenId);

  await registrarAuditoria({
    autorId: usuarioId,
    acao: "DEFINIR_SENHA",
    area: "AUTH",
    entidade: "usuario",
    entidadeId: usuarioId,
  });

  redirect("/login?definida=1");
}

const ERROS: Record<string, string> = {
  token: "Link inválido ou expirado. Solicite um novo.",
  confirma: "As senhas não coincidem.",
  fraca:
    "Senha fraca: mínimo 10 caracteres, com maiúsculas, minúsculas e número.",
};

export default async function DefinirSenhaPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; erro?: string }>;
}) {
  const { token, erro } = await searchParams;

  if (!token) {
    return (
      <main className="container" style={{ maxWidth: 420, marginTop: "6vh" }}>
        <div className="card">
          <p className="error">Link inválido: token ausente.</p>
        </div>
      </main>
    );
  }

  const alvo = await validarTokenSenha(token);
  const usuario = alvo ? await buscarUsuarioPorId(alvo.usuarioId) : null;
  const mensagem = erro ? ERROS[erro] ?? "Erro ao definir senha." : null;

  return (
    <main className="container" style={{ maxWidth: 420, marginTop: "6vh" }}>
      <h1>Definir senha</h1>
      {!alvo ? (
        <div className="card">
          <p className="error">Link inválido ou expirado. Solicite um novo.</p>
          <p className="muted">
            <a href="/recuperar">Solicitar recuperação de senha</a>
          </p>
        </div>
      ) : (
        <form className="card stack" action={definirAction}>
          <input type="hidden" name="token" value={token} />
          {usuario && (
            <p className="muted">
              Definindo senha para <strong>{usuario.email}</strong>.
            </p>
          )}
          {mensagem && <p className="error">{mensagem}</p>}
          <div className="field">
            <label htmlFor="senha">Nova senha</label>
            <input id="senha" name="senha" type="password" required autoFocus />
          </div>
          <div className="field">
            <label htmlFor="confirma">Confirmar senha</label>
            <input id="confirma" name="confirma" type="password" required />
          </div>
          <button className="btn" type="submit">
            Salvar senha
          </button>
        </form>
      )}
    </main>
  );
}
