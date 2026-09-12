import Link from "next/link";
import { requirePermissao } from "@/auth/guard";
import { queryOne } from "@/db/pool";

export const dynamic = "force-dynamic";

async function contar(sql: string): Promise<number> {
  const row = await queryOne<{ n: string }>(sql);
  return row ? Number(row.n) : 0;
}

export default async function PainelPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  await requirePermissao("PAINEL", "L");
  const { erro } = await searchParams;

  const [usuarios, fontes, fila, atas, iaConfigurada] = await Promise.all([
    contar("SELECT COUNT(*) n FROM usuario"),
    contar("SELECT COUNT(*) n FROM fonte_monitorada WHERE ativa = TRUE"),
    contar("SELECT COUNT(*) n FROM item_ingestao WHERE status = 'FILA'"),
    contar("SELECT COUNT(*) n FROM ata"),
    contar(
      "SELECT COUNT(*) n FROM config_modelo_ia WHERE fornecedor IS NOT NULL AND modelo IS NOT NULL",
    ),
  ]);

  const cards = [
    { rotulo: "Usuários", valor: usuarios, rota: "/admin/usuarios" },
    { rotulo: "Fontes ativas", valor: fontes, rota: "/admin/fontes" },
    { rotulo: "Na fila de ingestão", valor: fila, rota: "/admin/fontes" },
    { rotulo: "Atas", valor: atas, rota: "/admin/atas" },
  ];

  return (
    <div className="stack">
      <h1>Painel</h1>
      {erro === "sem_permissao" && (
        <p className="error">Você não tem permissão para acessar essa área.</p>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "1rem",
        }}
      >
        {cards.map((c) => (
          <Link key={c.rotulo} href={c.rota} className="card" style={{ textDecoration: "none" }}>
            <div className="muted" style={{ fontSize: "0.85rem" }}>
              {c.rotulo}
            </div>
            <div style={{ fontSize: "2rem", fontWeight: 700 }}>{c.valor}</div>
          </Link>
        ))}
      </div>

      <div className="card stack">
        <h2>Estado da IA</h2>
        {iaConfigurada > 0 ? (
          <p className="ok">
            {iaConfigurada} serviço(s) de IA configurado(s) e operante(s).
          </p>
        ) : (
          <p className="muted">
            Nenhum serviço de IA configurado ainda. Geração de atas e OCR
            aguardam configuração em{" "}
            <Link href="/admin/integracoes">Integrações</Link>.
          </p>
        )}
      </div>
    </div>
  );
}
