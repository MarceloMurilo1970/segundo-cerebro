-- 002 — Sessões e tokens de uso único (definição/recuperação de senha).
-- Guarda apenas o SHA-256 do token de sessão (nunca o token em claro).

CREATE TABLE IF NOT EXISTS sessao (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id    UUID NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  token_hash    TEXT NOT NULL UNIQUE,          -- SHA-256 do token do cookie
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ultimo_uso_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expira_em     TIMESTAMPTZ NOT NULL,
  user_agent    TEXT,
  ip            VARCHAR(64)
);

CREATE INDEX IF NOT EXISTS idx_sessao_usuario ON sessao(usuario_id);
CREATE INDEX IF NOT EXISTS idx_sessao_expira ON sessao(expira_em);

-- Tokens de uso único: definição de senha (1º acesso / convite) e recuperação.
CREATE TABLE IF NOT EXISTS token_senha (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id  UUID NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,            -- SHA-256 do token enviado por e-mail
  tipo        VARCHAR(20) NOT NULL,            -- DEFINICAO | RECUPERACAO
  usado_em    TIMESTAMPTZ,
  expira_em   TIMESTAMPTZ NOT NULL,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_token_senha_usuario ON token_senha(usuario_id);
