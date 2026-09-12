import type { Papel } from "./tipos";

/**
 * Áreas do sistema (fundação + domínio). Cada área tem um rótulo e uma rota.
 */
export type Area =
  | "PAINEL"
  | "USUARIOS"
  | "INTEGRACOES"
  | "AUDITORIA"
  | "FONTES"
  | "BASE"
  | "ATAS";

/** Ações possíveis sobre uma área: Criar, Editar, Ativar/aprovar, Ler. */
export type Acao = "C" | "E" | "A" | "L";

export interface AreaDef {
  area: Area;
  rotulo: string;
  rota: string;
}

export const AREAS: readonly AreaDef[] = [
  { area: "PAINEL", rotulo: "Painel", rota: "/admin" },
  { area: "USUARIOS", rotulo: "Usuários", rota: "/admin/usuarios" },
  { area: "INTEGRACOES", rotulo: "Integrações", rota: "/admin/integracoes" },
  { area: "AUDITORIA", rotulo: "Auditoria", rota: "/admin/auditoria" },
  { area: "FONTES", rotulo: "Fontes", rota: "/admin/fontes" },
  { area: "BASE", rotulo: "Base (MD)", rota: "/admin/base" },
  { area: "ATAS", rotulo: "Atas", rota: "/admin/atas" },
];

/**
 * Matriz de permissões por papel: conjunto de ações permitidas por área.
 * Permissão efetiva = união dos papéis do usuário. ADM_MASTER passa sempre.
 *
 * INTEGRACOES é exclusiva do ADM_MASTER (configuração de IA/e-mail/segredos):
 * essa exclusividade não pode ser delegada a ADM/USUARIO.
 */
type Matriz = Record<Papel, Partial<Record<Area, ReadonlySet<Acao>>>>;

const T = (...acoes: Acao[]) => new Set<Acao>(acoes);

const MATRIZ: Matriz = {
  ADM_MASTER: {
    // ADM_MASTER é tratado como curinga em pode(); a matriz aqui é ilustrativa.
    PAINEL: T("L"),
    USUARIOS: T("C", "E", "A", "L"),
    INTEGRACOES: T("C", "E", "A", "L"),
    AUDITORIA: T("L"),
    FONTES: T("C", "E", "A", "L"),
    BASE: T("C", "E", "A", "L"),
    ATAS: T("C", "E", "A", "L"),
  },
  ADM: {
    PAINEL: T("L"),
    USUARIOS: T("C", "E", "A", "L"),
    AUDITORIA: T("L"),
    // INTEGRACOES ausente de propósito: exclusiva do ADM_MASTER.
    FONTES: T("C", "E", "A", "L"),
    BASE: T("C", "E", "A", "L"),
    ATAS: T("C", "E", "A", "L"),
  },
  USUARIO: {
    PAINEL: T("L"),
    BASE: T("L", "E"),
    ATAS: T("C", "L"),
  },
};

/** Ações que só o ADM_MASTER pode executar, nunca delegáveis. */
const EXCLUSIVAS_MASTER: ReadonlyArray<{ area: Area; acao: Acao }> = [
  { area: "INTEGRACOES", acao: "C" },
  { area: "INTEGRACOES", acao: "E" },
  { area: "INTEGRACOES", acao: "A" },
  { area: "INTEGRACOES", acao: "L" },
];

function ehExclusivaMaster(area: Area, acao: Acao): boolean {
  return EXCLUSIVAS_MASTER.some((e) => e.area === area && e.acao === acao);
}

/**
 * Guard central: o conjunto de papéis pode executar `acao` na `area`?
 * ADM_MASTER passa sempre; demais papéis somam permissões (união).
 */
export function pode(papeis: Papel[], area: Area, acao: Acao): boolean {
  if (papeis.includes("ADM_MASTER")) return true;

  // Ação exclusiva do master e o usuário não é master → nega.
  if (ehExclusivaMaster(area, acao)) return false;

  for (const papel of papeis) {
    const permitido = MATRIZ[papel]?.[area];
    if (permitido && permitido.has(acao)) return true;
  }
  return false;
}

/** Áreas visíveis (o papel tem ao menos leitura) — para montar o menu. */
export function areasVisiveis(papeis: Papel[]): AreaDef[] {
  return AREAS.filter((a) => pode(papeis, a.area, "L"));
}

/** True se o conjunto de papéis tem acesso a qualquer parte do /admin. */
export function podeAcessarAdmin(papeis: Papel[]): boolean {
  return areasVisiveis(papeis).length > 0;
}
