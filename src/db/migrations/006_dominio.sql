-- 006 — Modelo de dados do domínio Segundo Cérebro.
-- base_config, fontes monitoradas, itens de ingestão, prompts e atas.

CREATE TABLE IF NOT EXISTS base_config (
  id             SMALLINT PRIMARY KEY DEFAULT 1,
  raiz_onedrive  TEXT NOT NULL,
  atualizado_por UUID REFERENCES usuario(id),
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT base_config_singleton CHECK (id = 1)
);

CREATE TABLE IF NOT EXISTS fonte_monitorada (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome             VARCHAR(120) NOT NULL,
  caminho_origem   TEXT NOT NULL,
  subpasta_espelho VARCHAR(160) NOT NULL,
  delta_token      TEXT,
  ativa            BOOLEAN NOT NULL DEFAULT TRUE,
  ultimo_erro      TEXT,
  ultima_sync_em   TIMESTAMPTZ,
  criado_em        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS item_ingestao (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fonte_id       UUID REFERENCES fonte_monitorada(id) ON DELETE CASCADE,
  arquivo_origem TEXT NOT NULL,
  hash_origem    TEXT NOT NULL,
  md_destino     TEXT,
  versao         INTEGER NOT NULL DEFAULT 1,
  metodo         VARCHAR(30),                -- copia | markitdown | ocr
  status         VARCHAR(20) NOT NULL DEFAULT 'FILA', -- FILA | OK | ERRO
  erro           TEXT,
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (fonte_id, arquivo_origem)
);

CREATE INDEX IF NOT EXISTS idx_item_status ON item_ingestao(status);

CREATE TABLE IF NOT EXISTS prompt_conversao (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  servico    VARCHAR(30) NOT NULL,           -- GERACAO_ATA
  versao     VARCHAR(60) NOT NULL,
  conteudo   TEXT NOT NULL,
  ativo      BOOLEAN NOT NULL DEFAULT FALSE,
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (servico, versao)
);

CREATE TABLE IF NOT EXISTS ata (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo              VARCHAR(240),
  md_destino          TEXT NOT NULL,
  transcricao_arquivo TEXT NOT NULL,
  prompt_versao       VARCHAR(60),
  criado_em           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Registra os serviços de IA do domínio SEM fornecedor/modelo (decisão §3):
-- nascem desativados até o ADM Master configurar no 1º acesso.
INSERT INTO config_modelo_ia (servico)
VALUES ('GERACAO_ATA'), ('OCR')
ON CONFLICT (servico) DO NOTHING;
