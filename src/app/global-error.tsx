"use client";

/**
 * Error boundary global (captura exceções em client components, inclusive
 * mismatch de hidratação por skew de versão após um deploy). Mostra uma tela
 * amigável com opção de recarregar, em vez do "Application error" cru.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="pt-BR">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          background: "#0f1115",
          color: "#e6e8eb",
          display: "flex",
          minHeight: "100vh",
          alignItems: "center",
          justifyContent: "center",
          margin: 0,
        }}
      >
        <div style={{ maxWidth: 460, padding: "2rem", textAlign: "center" }}>
          <h1 style={{ fontSize: "1.3rem" }}>Algo deu errado</h1>
          <p style={{ color: "#9aa1ac" }}>
            Ocorreu um erro ao carregar a página. Isso pode acontecer logo após
            uma atualização do sistema. Recarregar costuma resolver.
          </p>
          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
            <button
              onClick={() => reset()}
              style={{
                padding: "0.55rem 0.9rem",
                background: "#5b8cff",
                color: "#fff",
                border: "none",
                borderRadius: 8,
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              Tentar de novo
            </button>
            <button
              onClick={() => {
                // Recarrega sem cache para descartar bundle antigo.
                window.location.reload();
              }}
              style={{
                padding: "0.55rem 0.9rem",
                background: "#1e222b",
                color: "#e6e8eb",
                border: "1px solid #2a2f3a",
                borderRadius: 8,
                cursor: "pointer",
              }}
            >
              Recarregar página
            </button>
          </div>
          {error.digest && (
            <p style={{ color: "#6b7280", fontSize: "0.75rem", marginTop: 16 }}>
              ref: {error.digest}
            </p>
          )}
        </div>
      </body>
    </html>
  );
}
