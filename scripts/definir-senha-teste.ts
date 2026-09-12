import { readFile } from "node:fs/promises";
import { validarTokenSenha, marcarTokenUsado } from "@/auth/tokens-senha";
import { definirSenhaUsuario } from "@/auth/usuarios-repo";
import { hashSenha } from "@/auth/senha";
import { getPool } from "@/db/pool";

async function main() {
  const env = await readFile(".env", "utf8");
  for (const l of env.split("\n")) {
    const t = l.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i > -1) process.env[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }

  const token = process.argv[2];
  const senha = process.argv[3];
  if (!token || !senha) {
    console.error("uso: definir-senha-teste <token> <senha>");
    process.exit(1);
  }
  const alvo = await validarTokenSenha(token);
  if (!alvo) {
    console.error("token inválido");
    process.exit(1);
  }
  await definirSenhaUsuario(alvo.usuarioId, await hashSenha(senha));
  await marcarTokenUsado(alvo.tokenId);
  console.log("SENHA_DEFINIDA");
  await getPool().end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
