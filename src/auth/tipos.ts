export type Papel = "ADM_MASTER" | "ADM" | "USUARIO";

export const PAPEIS: readonly Papel[] = ["ADM_MASTER", "ADM", "USUARIO"];

export type StatusUsuario = "ATIVO" | "SUSPENSO";

export interface Usuario {
  id: string;
  email: string;
  nome: string;
  precisaDefinirSenha: boolean;
  status: StatusUsuario;
  criadoEm: Date;
  ultimoAcessoEm: Date | null;
}

export interface UsuarioComPapeis extends Usuario {
  papeis: Papel[];
}

export const ADM_MASTER_EMAIL = "marcelo.murilo.silva@gmail.com";
