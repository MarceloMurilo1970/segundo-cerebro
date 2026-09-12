-- 004 — Configuração de integrações: credenciais chave/valor e modelos de IA.
-- Segredos podem residir em config_credencial (acesso restrito) ou vir do env.

CREATE TABLE IF NOT EXISTS config_credencial (
  chave          VARCHAR(80) PRIMARY KEY,
  valor          TEXT,
  atualizado_por UUID REFERENCES usuario(id),
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enum de serviços de IA. Começa com os do blueprint; o domínio estende em 005.
DO $$
BEGIN
  CREATE TYPE servico_ia AS ENUM ('CONVERSACAO', 'EXTRACAO', 'TRADUCAO');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE IF NOT EXISTS config_modelo_ia (
  servico        servico_ia PRIMARY KEY,
  fornecedor     VARCHAR(60),            -- NULL = não configurado
  modelo         VARCHAR(120),           -- NULL = não configurado
  versao_prompt  VARCHAR(60),
  teto_custo     NUMERIC(10,4),
  teto_ativo     BOOLEAN NOT NULL DEFAULT FALSE,
  atualizado_por UUID REFERENCES usuario(id),
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- NOTA: este projeto (Segundo Cérebro) NÃO semeia modelo default (decisão
-- travada §3). Serviços nascem não configurados e desativados até o ADM
-- Master informar fornecedor/modelo. Por isso não há INSERT de seed aqui.
