-- 001 — Usuários, papéis (RBAC) e seed do ADM Master.
-- Idempotente: enum via DO/EXCEPTION, tabelas IF NOT EXISTS, seed ON CONFLICT.

DO $$
BEGIN
  CREATE TYPE usuario_papel_tipo AS ENUM ('ADM_MASTER', 'ADM', 'USUARIO');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE IF NOT EXISTS usuario (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email                 VARCHAR(254) NOT NULL UNIQUE,
  nome                  VARCHAR(200) NOT NULL,
  senha_hash            TEXT,
  precisa_definir_senha BOOLEAN NOT NULL DEFAULT TRUE,
  status                VARCHAR(20) NOT NULL DEFAULT 'ATIVO',
  criado_em             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ultimo_acesso_em      TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS usuario_papel (
  usuario_id    UUID NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  papel         usuario_papel_tipo NOT NULL,
  concedido_em  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  concedido_por UUID REFERENCES usuario(id),
  PRIMARY KEY (usuario_id, papel)
);

-- Seed do ADM Master (fixo, sem senha; força definição no 1º acesso).
INSERT INTO usuario (email, nome, precisa_definir_senha)
VALUES ('marcelo.murilo.silva@gmail.com', 'Marcelo Murilo Silva', TRUE)
ON CONFLICT (email) DO NOTHING;

INSERT INTO usuario_papel (usuario_id, papel)
SELECT id, 'ADM_MASTER' FROM usuario
WHERE email = 'marcelo.murilo.silva@gmail.com'
ON CONFLICT DO NOTHING;
