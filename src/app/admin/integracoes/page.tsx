import { requirePermissao } from "@/auth/guard";
import { PainelIntegracoes } from "./PainelIntegracoes";

export const dynamic = "force-dynamic";

export default async function IntegracoesPage() {
  // Exclusiva do ADM Master (INTEGRACOES não é delegável no RBAC).
  await requirePermissao("INTEGRACOES", "L");

  return (
    <div className="stack">
      <h1>Integrações</h1>
      <p className="muted">
        Configure IA, e-mail, OAuth e Microsoft Graph em runtime. Segredos são
        gravados de forma segura e nunca exibidos em claro.
      </p>
      <PainelIntegracoes />
    </div>
  );
}
