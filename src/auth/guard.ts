import { redirect } from "next/navigation";
import { getSessaoAtual, type Sessao } from "./sessao";
import { pode, podeAcessarAdmin, type Area, type Acao } from "./rbac";
import { registrarAuditoria } from "@/auditoria/registro";

/** Exige sessão válida; redireciona ao login se ausente. Para Server Components. */
export async function requireSessao(): Promise<Sessao> {
  const sessao = await getSessaoAtual();
  if (!sessao) redirect("/login");
  return sessao;
}

/** Exige acesso ao /admin (qualquer área). */
export async function requireAdmin(): Promise<Sessao> {
  const sessao = await requireSessao();
  if (!podeAcessarAdmin(sessao.usuario.papeis)) {
    redirect("/?erro=sem_acesso");
  }
  return sessao;
}

/**
 * Exige permissão específica (area × ação). Registra tentativa negada em
 * auditoria e redireciona. Para Server Components.
 */
export async function requirePermissao(
  area: Area,
  acao: Acao,
): Promise<Sessao> {
  const sessao = await requireSessao();
  if (!pode(sessao.usuario.papeis, area, acao)) {
    await registrarAuditoria({
      autorId: sessao.usuario.id,
      papel: sessao.usuario.papeis.join(","),
      acao: `${acao}:${area}`,
      area,
      negada: true,
    });
    redirect("/admin?erro=sem_permissao");
  }
  return sessao;
}

/** Versão para rotas de API: lança em vez de redirecionar. */
export class ErroAutorizacao extends Error {
  constructor(
    public readonly httpStatus: number,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = "ErroAutorizacao";
  }
}

/** Exige sessão numa rota de API; lança ErroAutorizacao(401) se ausente. */
export async function exigirSessaoApi(): Promise<Sessao> {
  const sessao = await getSessaoAtual();
  if (!sessao) throw new ErroAutorizacao(401, "Não autenticado.");
  return sessao;
}

/** Exige permissão numa rota de API; lança 401/403. Audita negativas. */
export async function exigirPermissaoApi(
  area: Area,
  acao: Acao,
): Promise<Sessao> {
  const sessao = await exigirSessaoApi();
  if (!pode(sessao.usuario.papeis, area, acao)) {
    await registrarAuditoria({
      autorId: sessao.usuario.id,
      papel: sessao.usuario.papeis.join(","),
      acao: `${acao}:${area}`,
      area,
      negada: true,
    });
    throw new ErroAutorizacao(403, "Sem permissão para esta ação.");
  }
  return sessao;
}
