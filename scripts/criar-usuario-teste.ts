import { readFile } from "node:fs/promises";
import { criarUsuario, listarUsuarios } from "@/auth/usuarios-repo";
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
  const email = "teste.usuario@example.com";
  const existentes = await listarUsuarios();
  if (!existentes.some((u) => u.email === email)) {
    const u = await criarUsuario(email, "Usuário de Teste");
    await criarTokenSenha(u.id, "DEFINICAO");
    console.log("CRIADO:" + u.id);
  } else {
    console.log("JA_EXISTIA");
  }
  const lista = await listarUsuarios();
  console.log("TOTAL:" + lista.length);
  for (const u of lista) console.log(`  ${u.email} papeis=[${u.papeis.join(",")}] status=${u.status}`);
  await getPool().end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
