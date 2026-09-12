import { readFile } from "node:fs/promises";
async function main(){
  const env = await readFile(".env","utf8");
  for(const l of env.split("\n")){const t=l.trim();if(!t||t.startsWith("#"))continue;const i=t.indexOf("=");if(i>-1)process.env[t.slice(0,i).trim()]=t.slice(i+1).trim();}
  const { buscarUsuarioPorEmail } = await import("@/auth/usuarios-repo");
  const { conferirSenha } = await import("@/auth/senha");
  const u = await buscarUsuarioPorEmail("marcelo.murilo.silva@gmail.com");
  if(!u){console.log("SEM_USUARIO");process.exit(1);}
  console.log("precisaDefinirSenha:", u.precisaDefinirSenha);
  console.log("temHash:", Boolean(u.senhaHash));
  console.log("senhaConfere:", await conferirSenha("SenhaForte123", u.senhaHash ?? ""));
  console.log("senhaErrada:", await conferirSenha("errada", u.senhaHash ?? ""));
  const { getPool } = await import("@/db/pool");
  await getPool().end();
}
main().catch(e=>{console.error(e);process.exit(1);});
