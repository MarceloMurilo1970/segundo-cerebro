import { enviarEmail } from "./cliente";
import type { TipoTokenSenha } from "@/auth/tokens-senha";

function appUrl(): string {
  return process.env.APP_URL ?? "http://localhost:3000";
}

/**
 * Envia o link de definição/recuperação de senha. Se o SMTP não estiver
 * configurado, o link é registrado no log do servidor (bootstrap / dev).
 */
export async function enviarLinkRecuperacao(
  email: string,
  token: string,
  tipo: TipoTokenSenha,
): Promise<void> {
  const url = `${appUrl()}/definir-senha?token=${encodeURIComponent(token)}`;
  const acao =
    tipo === "DEFINICAO" ? "definir sua senha" : "redefinir sua senha";

  const html = `
    <p>Olá,</p>
    <p>Use o link abaixo para ${acao} no Segundo Cérebro:</p>
    <p><a href="${url}">${url}</a></p>
    <p>Este link expira em breve e só pode ser usado uma vez.</p>
    <p>Se você não solicitou, ignore esta mensagem.</p>
  `;

  const res = await enviarEmail({
    para: email,
    assunto: "Segundo Cérebro — link para definir sua senha",
    html,
  });

  if (!res.enviado) {
    // Fallback de bootstrap/dev: link visível no log (nunca em produção real).
    console.log(`[email:fallback] Link de senha para ${email}: ${url}`);
  }
}

/** Envia o convite de novo usuário com o link de definição de senha. */
export async function enviarConvite(
  email: string,
  nome: string,
  token: string,
): Promise<void> {
  const url = `${appUrl()}/definir-senha?token=${encodeURIComponent(token)}`;
  const html = `
    <p>Olá, ${nome}!</p>
    <p>Sua conta no Segundo Cérebro foi criada. Defina sua senha no link:</p>
    <p><a href="${url}">${url}</a></p>
    <p>O link expira em alguns dias.</p>
  `;
  const res = await enviarEmail({
    para: email,
    assunto: "Segundo Cérebro — bem-vindo, defina sua senha",
    html,
  });
  if (!res.enviado) {
    console.log(`[email:fallback] Convite para ${email}: ${url}`);
  }
}
