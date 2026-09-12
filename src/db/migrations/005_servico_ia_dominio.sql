-- 005 — Estende o enum servico_ia com os serviços deste domínio.
-- Isolado do uso (a 006 insere as linhas) — ALTER TYPE ADD VALUE roda sozinho.

ALTER TYPE servico_ia ADD VALUE IF NOT EXISTS 'GERACAO_ATA';
ALTER TYPE servico_ia ADD VALUE IF NOT EXISTS 'OCR';
