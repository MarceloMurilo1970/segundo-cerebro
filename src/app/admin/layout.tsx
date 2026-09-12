import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/auth/guard";
import { areasVisiveis } from "@/auth/rbac";

// no-store + noindex em toda a área administrativa.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sessao = await requireAdmin();
  const areas = areasVisiveis(sessao.usuario.papeis);
  const papelPrincipal = sessao.usuario.papeis.includes("ADM_MASTER")
    ? "ADM Master"
    : sessao.usuario.papeis.includes("ADM")
      ? "Administrador"
      : "Usuário";

  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      <aside
        style={{
          width: 230,
          background: "var(--panel)",
          borderRight: "1px solid var(--border)",
          padding: "1.2rem 0.8rem",
          display: "flex",
          flexDirection: "column",
          gap: "0.3rem",
        }}
      >
        <div style={{ padding: "0 0.6rem 1rem" }}>
          <strong>Segundo Cérebro</strong>
          <div className="muted" style={{ fontSize: "0.8rem" }}>
            {papelPrincipal}
          </div>
        </div>
        <nav className="stack" style={{ flex: 1 }}>
          {areas.map((a) => (
            <Link
              key={a.area}
              href={a.rota}
              style={{
                display: "block",
                padding: "0.5rem 0.6rem",
                borderRadius: "var(--radius)",
                color: "var(--text)",
              }}
            >
              {a.rotulo}
            </Link>
          ))}
        </nav>
        <div
          style={{
            borderTop: "1px solid var(--border)",
            paddingTop: "0.8rem",
            fontSize: "0.85rem",
          }}
        >
          <div className="muted" style={{ marginBottom: "0.5rem" }}>
            {sessao.usuario.email}
          </div>
          {/* Logout por POST: nunca é prefetchado (um GET prefetchado
              destruiria a sessão logo após o login). */}
          <form action="/logout" method="post">
            <button
              type="submit"
              style={{
                background: "none",
                border: "none",
                color: "var(--accent)",
                cursor: "pointer",
                padding: 0,
                font: "inherit",
              }}
            >
              Sair
            </button>
          </form>
        </div>
      </aside>
      <main style={{ flex: 1, overflow: "auto" }}>
        <div className="container">{children}</div>
      </main>
    </div>
  );
}
