# Segundo Cérebro

Base de conhecimento pessoal em Markdown, com ingestão de documentos do OneDrive
(via Microsoft Graph), geração de atas por IA, e busca — construída sobre a
fundação padrão (autenticação, RBAC, administração e configuração em runtime).

Stack: **Next.js 15 (App Router) + PostgreSQL (`pg`) + TypeScript strict**.

---

## Requisitos

- Node.js 20+ (testado em 26)
- PostgreSQL 14+ (testado em 16)
- (Opcional) Python 3 com `markitdown` para conversão de documentos:
  `pip install markitdown[all]`

## Configuração local

1. Crie o banco:
   ```bash
   createdb segundo_cerebro
   ```
2. Copie `.env.example` para `.env` e ajuste `DATABASE_URL` / `APP_URL`:
   ```bash
   cp .env.example .env
   ```
3. Instale dependências e aplique as migrations:
   ```bash
   npm install
   npm run migrate
   ```
4. Suba em desenvolvimento:
   ```bash
   npm run dev
   ```
   As migrations também são aplicadas automaticamente no boot (idempotentes).

## Primeiro acesso (ADM Master)

O ADM Master `marcelo.murilo.silva@gmail.com` é semeado sem senha
(`precisa_definir_senha = TRUE`). Para definir a senha:

1. Acesse `/recuperar`, informe o e-mail do ADM Master.
2. Sem SMTP configurado, o link de definição aparece **no log do servidor**
   (procure por `[email:fallback]`). Com SMTP configurado, chega por e-mail.
3. Abra o link `/definir-senha?token=...` e defina a senha.

Depois, em **Integrações**, o ADM Master configura IA, e-mail e Microsoft Graph
em runtime (sem novo deploy). Nada disso tem valor padrão: os recursos ficam
desligados até serem configurados.

## Áreas administrativas (`/admin`)

- **Painel** — visão geral.
- **Usuários** — criar, conceder/revogar papéis (ADM/USUÁRIO), suspender.
- **Integrações** — IA (OpenAI-compatible), SMTP, Google OAuth, Microsoft Graph.
  Segredos são write-only (nunca exibidos em claro).
- **Auditoria** — registro somente-inserção das escritas administrativas.
- **Fontes** — cadastro da raiz da base e das pastas-fonte monitoradas.
- **Base (MD)** — busca, visualização e edição dos `.md`; índices (MOC) e backup.
- **Atas** — geração de ata a partir de transcrição (serviço `GERACAO_ATA`).

## Worker de ingestão

Lê as fontes via Graph (delta), converte para Markdown (MarkItDown/OCR),
versiona alterações em `_versoes/` e grava no espelho.

```bash
npm run worker            # uma passada por todas as fontes ativas
npm run worker -- --loop 60   # em loop, a cada 60s
```

Requer Microsoft Graph configurado em Integrações. Arquivos já-texto são
espelhados normalmente; scans e geração de ata aguardam a configuração de
`OCR`/`GERACAO_ATA`.

## Estrutura da base (sob a Raiz configurada)

```
<RAIZ>/
├── atas/                 atas geradas
│   └── _transcricoes/    transcrições originais
├── espelhos/<fonte>/     espelho MD de cada fonte
├── _indices/             índices (MOC) por tipo/fonte/ano
└── _versoes/             histórico de versões substituídas
```

Config e estado do app ficam no PostgreSQL — nunca sob a Raiz.

## Scripts úteis

- `npm run typecheck` — checagem de tipos.
- `npm run migrate` — aplica migrations manualmente.
- `npm run build` / `npm start` — build e execução em produção.

## Segurança

- Segredos ficam no banco (mascarados na UI) ou em `.env` (fallback); nunca no
  repositório. Sessão guarda apenas o SHA-256 do token (cookie httpOnly).
- Área `/admin` com `no-store` + `noindex`. Escritas administrativas auditadas.
- Uploads/edições de `.md` com proteção anti path-traversal.
