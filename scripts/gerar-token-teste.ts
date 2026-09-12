import { readFile } from "node:fs/promises";
import { buscarUsuarioPorEmail } from "@/auth/usuarios-repo";
import { criarTokenSenha } from "@/auth/tokens-senha";
import { getPool } from "@/db/pool";

async function main() {
  const env = await readFile(".env", "utf8");
  for (const l of env.split("\n")) {
    const t = l.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i > -1) process.env[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }

  const email = process.argv[2] ?? "marcelo.murilo.silva@gmail.com";
  const u = await buscarUsuarioPorEmail(email);
  if (!u) {
    console.error("usuário não encontrado");
    process.exit(1);
  }
  const token = await criarTokenSenha(u.id, "DEFINICAO");
  console.log("TOKEN:" + token);
  await getPool().end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
