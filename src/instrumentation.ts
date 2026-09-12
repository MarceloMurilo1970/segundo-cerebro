/**
 * Hook de inicialização do Next (roda uma vez no boot do servidor, inclusive
 * no output standalone). Aplica as migrations idempotentes antes de servir,
 * garantindo o banco pronto sem passo manual pós-deploy.
 */
export async function register() {
  // Só no runtime Node (não no edge).
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { runMigrations } = await import("@/db/migrate");
    await runMigrations();
  } catch (e) {
    // Não derruba o boot; a 1ª rota que tocar o banco tenta de novo
    // (garantirBanco). Loga para diagnóstico.
    console.error(
      "[instrumentation] falha ao aplicar migrations no boot:",
      e instanceof Error ? e.message : e,
    );
  }
}
