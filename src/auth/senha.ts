import bcrypt from "bcryptjs";

const ROUNDS = 12;

export async function hashSenha(senha: string): Promise<string> {
  return bcrypt.hash(senha, ROUNDS);
}

export async function conferirSenha(
  senha: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(senha, hash);
}

/** Política mínima de senha. Retorna erro legível ou null se válida. */
export function validarForcaSenha(senha: string): string | null {
  if (senha.length < 10) {
    return "A senha deve ter ao menos 10 caracteres.";
  }
  if (!/[a-z]/.test(senha) || !/[A-Z]/.test(senha)) {
    return "A senha deve conter letras maiúsculas e minúsculas.";
  }
  if (!/[0-9]/.test(senha)) {
    return "A senha deve conter ao menos um número.";
  }
  return null;
}
