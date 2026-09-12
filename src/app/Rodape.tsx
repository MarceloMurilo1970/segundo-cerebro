/**
 * Rodapé com a versão/commit em produção. O SHA é injetado no build
 * (NEXT_PUBLIC_COMMIT_SHA). Cai para "dev" quando ausente.
 */
export function Rodape() {
  const sha = process.env.NEXT_PUBLIC_COMMIT_SHA || "dev";
  const curto = sha.slice(0, 7);
  return (
    <footer
      style={{
        padding: "0.6rem 1rem",
        color: "var(--muted)",
        fontSize: "0.72rem",
        borderTop: "1px solid var(--border)",
        textAlign: "center",
      }}
    >
      Segundo Cérebro · build {curto}
    </footer>
  );
}
