import { credencial } from "@/config/credenciais";

/**
 * Cliente Microsoft Graph (OneDrive), plugável via config de Integrações
 * (GRAPH_TENANT_ID, GRAPH_CLIENT_ID, GRAPH_CLIENT_SECRET, GRAPH_DRIVE_ID).
 *
 * Fluxo: client credentials (app-only). Se as credenciais faltarem, os métodos
 * lançam GraphNaoConfigurado — o worker degrada sem quebrar o resto do sistema.
 */

export class GraphNaoConfigurado extends Error {
  constructor() {
    super("Microsoft Graph não configurado (defina GRAPH_* em Integrações).");
    this.name = "GraphNaoConfigurado";
  }
}

export interface GraphConfig {
  tenantId: string;
  clientId: string;
  clientSecret: string;
  driveId: string;
}

export async function resolverConfigGraph(): Promise<GraphConfig | null> {
  const tenantId = await credencial("GRAPH_TENANT_ID");
  const clientId = await credencial("GRAPH_CLIENT_ID");
  const clientSecret = await credencial("GRAPH_CLIENT_SECRET");
  const driveId = await credencial("GRAPH_DRIVE_ID");
  if (!tenantId || !clientId || !clientSecret || !driveId) return null;
  return { tenantId, clientId, clientSecret, driveId };
}

export async function graphConfigurado(): Promise<boolean> {
  return (await resolverConfigGraph()) !== null;
}

// Cache simples de token em memória (por processo).
let tokenCache: { token: string; expiraEm: number } | null = null;

async function obterToken(cfg: GraphConfig): Promise<string> {
  if (tokenCache && Date.now() < tokenCache.expiraEm - 60_000) {
    return tokenCache.token;
  }
  const url = `https://login.microsoftonline.com/${cfg.tenantId}/oauth2/v2.0/token`;
  const body = new URLSearchParams({
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    scope: "https://graph.microsoft.com/.default",
    grant_type: "client_credentials",
  });
  const resp = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!resp.ok) {
    const t = await resp.text().catch(() => "");
    throw new Error(`Falha ao obter token Graph (${resp.status}): ${t.slice(0, 200)}`);
  }
  const dados = (await resp.json()) as {
    access_token: string;
    expires_in: number;
  };
  tokenCache = {
    token: dados.access_token,
    expiraEm: Date.now() + dados.expires_in * 1000,
  };
  return dados.access_token;
}

export interface DriveItem {
  id: string;
  name: string;
  /** Caminho relativo à raiz do drive (parentReference.path + name). */
  caminhoRelativo: string;
  tamanho: number;
  ehPasta: boolean;
  /** Hash de conteúdo fornecido pelo OneDrive (quickXorHash), quando disponível. */
  hash: string | null;
  /** eTag/cTag — muda quando o conteúdo muda; fallback para dedupe. */
  ctag: string | null;
  removido: boolean;
  downloadUrl: string | null;
}

interface GraphDriveItemRaw {
  id: string;
  name?: string;
  size?: number;
  folder?: unknown;
  deleted?: unknown;
  cTag?: string;
  parentReference?: { path?: string };
  file?: { hashes?: { quickXorHash?: string; sha256Hash?: string } };
  "@microsoft.graph.downloadUrl"?: string;
}

function normalizarItem(raw: GraphDriveItemRaw): DriveItem {
  const parentPath = raw.parentReference?.path ?? "";
  // path vem como "/drive/root:/Pasta/Sub" — extrai a parte após "root:".
  const idx = parentPath.indexOf("root:");
  const base = idx >= 0 ? parentPath.slice(idx + 5) : "";
  const caminhoRelativo = `${base}/${raw.name ?? ""}`.replace(/^\/+/, "");
  const hashes = raw.file?.hashes;
  return {
    id: raw.id,
    name: raw.name ?? "",
    caminhoRelativo,
    tamanho: raw.size ?? 0,
    ehPasta: Boolean(raw.folder),
    hash: hashes?.quickXorHash ?? hashes?.sha256Hash ?? null,
    ctag: raw.cTag ?? null,
    removido: Boolean(raw.deleted),
    downloadUrl: raw["@microsoft.graph.downloadUrl"] ?? null,
  };
}

export interface DeltaResultado {
  itens: DriveItem[];
  deltaTokenProximo: string | null;
}

/**
 * Enumera mudanças de uma pasta via delta. Se deltaToken for null, faz um scan
 * inicial completo e retorna o token para as próximas execuções incrementais.
 *
 * `caminhoPasta` é relativo à raiz do drive (ex.: "Documentos/Fonte1").
 */
export async function listarDelta(
  caminhoPasta: string,
  deltaToken: string | null,
): Promise<DeltaResultado> {
  const cfg = await resolverConfigGraph();
  if (!cfg) throw new GraphNaoConfigurado();
  const token = await obterToken(cfg);

  const base = `https://graph.microsoft.com/v1.0/drives/${cfg.driveId}`;
  let url: string;
  if (deltaToken) {
    // token pode ser uma URL de continuação ou um token puro
    url = deltaToken.startsWith("http")
      ? deltaToken
      : `${base}/root:/${encodeURI(caminhoPasta)}:/delta?token=${encodeURIComponent(deltaToken)}`;
  } else {
    url = `${base}/root:/${encodeURI(caminhoPasta)}:/delta`;
  }

  const itens: DriveItem[] = [];
  let proximoDelta: string | null = null;

  while (url) {
    const resp = await fetch(url, {
      headers: { authorization: `Bearer ${token}` },
    });
    if (!resp.ok) {
      const t = await resp.text().catch(() => "");
      throw new Error(`Graph delta ${resp.status}: ${t.slice(0, 200)}`);
    }
    const dados = (await resp.json()) as {
      value?: GraphDriveItemRaw[];
      "@odata.nextLink"?: string;
      "@odata.deltaLink"?: string;
    };
    for (const raw of dados.value ?? []) {
      const item = normalizarItem(raw);
      if (!item.ehPasta) itens.push(item);
    }
    if (dados["@odata.nextLink"]) {
      url = dados["@odata.nextLink"];
    } else {
      proximoDelta = dados["@odata.deltaLink"] ?? null;
      url = "";
    }
  }

  return { itens, deltaTokenProximo: proximoDelta };
}

/** Baixa o conteúdo de um item por ID. */
export async function baixarConteudo(itemId: string): Promise<Buffer> {
  const cfg = await resolverConfigGraph();
  if (!cfg) throw new GraphNaoConfigurado();
  const token = await obterToken(cfg);
  const url = `https://graph.microsoft.com/v1.0/drives/${cfg.driveId}/items/${itemId}/content`;
  const resp = await fetch(url, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!resp.ok) {
    throw new Error(`Graph download ${resp.status} para item ${itemId}`);
  }
  const arr = await resp.arrayBuffer();
  return Buffer.from(arr);
}

/** Sobe/atualiza um arquivo de texto na base (escrita da base via Graph). */
export async function subirTexto(
  caminhoRelativo: string,
  conteudo: string,
): Promise<void> {
  const cfg = await resolverConfigGraph();
  if (!cfg) throw new GraphNaoConfigurado();
  const token = await obterToken(cfg);
  const url = `https://graph.microsoft.com/v1.0/drives/${cfg.driveId}/root:/${encodeURI(
    caminhoRelativo,
  )}:/content`;
  const resp = await fetch(url, {
    method: "PUT",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "text/markdown",
    },
    body: conteudo,
  });
  if (!resp.ok) {
    const t = await resp.text().catch(() => "");
    throw new Error(`Graph upload ${resp.status}: ${t.slice(0, 200)}`);
  }
}

/** Testa a conexão Graph (obtém token). Não lança. */
export async function testarGraph(): Promise<{ ok: boolean; detalhe: string }> {
  const cfg = await resolverConfigGraph();
  if (!cfg) return { ok: false, detalhe: "Graph não configurado." };
  try {
    await obterToken(cfg);
    return { ok: true, detalhe: `Token obtido para o drive ${cfg.driveId}.` };
  } catch (e) {
    return { ok: false, detalhe: e instanceof Error ? e.message : String(e) };
  }
}
