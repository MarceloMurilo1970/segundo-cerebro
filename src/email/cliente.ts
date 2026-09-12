import nodemailer, { type Transporter } from "nodemailer";
import { credencial } from "@/config/credenciais";

export interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  pass?: string;
  fromEmail: string;
  fromName: string;
}

/** Resolve a config de e-mail em runtime (banco→env). Null se incompleta. */
export async function resolverConfigEmail(): Promise<EmailConfig | null> {
  const host = await credencial("SMTP_HOST");
  const fromEmail = await credencial("SMTP_FROM_EMAIL");
  if (!host || !fromEmail) return null;

  const portStr = (await credencial("SMTP_PORT")) ?? "587";
  const secureStr = (await credencial("SMTP_SECURE")) ?? "false";

  return {
    host,
    port: Number.parseInt(portStr, 10) || 587,
    secure: secureStr === "true" || secureStr === "1",
    user: await credencial("SMTP_USER"),
    pass: await credencial("SMTP_PASS"),
    fromEmail,
    fromName: (await credencial("SMTP_FROM_NAME")) ?? "Segundo Cérebro",
  };
}

function criarTransport(cfg: EmailConfig): Transporter {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: cfg.user ? { user: cfg.user, pass: cfg.pass ?? "" } : undefined,
  });
}

export interface Mensagem {
  para: string;
  assunto: string;
  html: string;
  texto?: string;
}

/**
 * Envia um e-mail. Se o SMTP não estiver configurado, NÃO quebra: registra e
 * retorna { enviado:false } (degradação graciosa). O chamador decide o fallback.
 */
export async function enviarEmail(
  msg: Mensagem,
): Promise<{ enviado: boolean; motivo?: string }> {
  const cfg = await resolverConfigEmail();
  if (!cfg) {
    console.warn(
      `[email] SMTP não configurado. Mensagem para ${msg.para} NÃO enviada: "${msg.assunto}"`,
    );
    return { enviado: false, motivo: "smtp_nao_configurado" };
  }

  const transport = criarTransport(cfg);
  await transport.sendMail({
    from: `"${cfg.fromName}" <${cfg.fromEmail}>`,
    to: msg.para,
    subject: msg.assunto,
    text: msg.texto ?? msg.html.replace(/<[^>]+>/g, ""),
    html: msg.html,
  });
  return { enviado: true };
}

/** Testa a conexão SMTP com a config atual. Usado no botão "Testar" da UI. */
export async function testarEmail(): Promise<{
  ok: boolean;
  detalhe: string;
}> {
  const cfg = await resolverConfigEmail();
  if (!cfg) return { ok: false, detalhe: "SMTP não configurado." };
  try {
    const transport = criarTransport(cfg);
    await transport.verify();
    return { ok: true, detalhe: `Conectado a ${cfg.host}:${cfg.port}.` };
  } catch (e) {
    return { ok: false, detalhe: e instanceof Error ? e.message : String(e) };
  }
}
