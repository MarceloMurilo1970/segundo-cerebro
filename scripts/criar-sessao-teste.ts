import { readFile } from "node:fs/promises";
import { randomBytes, createHash } from "node:crypto";
import { buscarUsuarioPorEmail } from "@/auth/usuarios-repo";
import { query, getPool } from "@/db/pool";

async function main() {
  const env = await readFile(".env", "utf8");
  for (const l of env.split("\n")) {
    const t = l.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i > -1) process.env[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }

  const u = await buscarUsuarioPorEmail("marcelo.murilo.silva@gmail.com");
  if (!u) throw new Error("sem usuário");
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expira = new Date(Date.now() + 24 * 3600 * 1000);
  await query(
    "INSERT INTO sessao (usuario_id, token_hash, expira_em) VALUES ($1,$2,$3)",
    [u.id, tokenHash, expira],
  );
  console.log("COOKIE:" + token);
  await getPool().end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
