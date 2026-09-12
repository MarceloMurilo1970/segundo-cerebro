-- 003 — Auditoria (somente inserção). Nunca gravar valor de segredo.

CREATE TABLE IF NOT EXISTS auditoria (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  autor_id       UUID REFERENCES usuario(id),
  papel          VARCHAR(40),
  acao           VARCHAR(80) NOT NULL,
  area           VARCHAR(40),
  entidade       VARCHAR(80),
  entidade_id    VARCHAR(120),
  valor_anterior JSONB,
  valor_novo     JSONB,
  negada         BOOLEAN NOT NULL DEFAULT FALSE,
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auditoria_criado ON auditoria(criado_em DESC);
CREATE INDEX IF NOT EXISTS idx_auditoria_autor ON auditoria(autor_id);
