# syntax=docker/dockerfile:1

# ── Etapa 1: dependências ────────────────────────────────────────────────────
FROM node:22-alpine AS deps
WORKDIR /app
# libc6-compat ajuda pacotes nativos no Alpine.
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json ./
RUN npm ci

# ── Etapa 2: build ───────────────────────────────────────────────────────────
FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# SHA do commit para exibir no rodapé. O Dokploy pode passar --build-arg
# COMMIT_SHA=$(git rev-parse HEAD); se ausente, tenta ler de .git; senão "dev".
ARG COMMIT_SHA=""
RUN set -e; \
    if [ -n "$COMMIT_SHA" ]; then echo "$COMMIT_SHA" > .commit_sha; \
    elif [ -f .git/HEAD ]; then \
      HEADREF=$(cat .git/HEAD); \
      case "$HEADREF" in \
        ref:*) REF=$(echo "$HEADREF" | sed 's/ref: //'); \
          if [ -f ".git/$REF" ]; then cat ".git/$REF" > .commit_sha; \
          elif [ -f .git/packed-refs ]; then grep " $REF$" .git/packed-refs | cut -d' ' -f1 > .commit_sha; \
          else echo "dev" > .commit_sha; fi ;; \
        *) echo "$HEADREF" > .commit_sha ;; \
      esac; \
    else echo "dev" > .commit_sha; fi; \
    echo "commit sha para o rodape: $(cat .commit_sha)"
ENV NEXT_PUBLIC_COMMIT_SHA_FILE=/app/.commit_sha
# Injeta o SHA como variável pública do Next no build.
ENV NEXT_TELEMETRY_DISABLED=1
RUN NEXT_PUBLIC_COMMIT_SHA="$(cat .commit_sha)" npm run build

# ── Etapa 3: runner (imagem final enxuta) ────────────────────────────────────
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# O banco gerenciado usa cadeia autoassinada; o pool trata via ssl.
ENV DATABASE_SSL=true
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Usuário não-root.
RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

# Artefatos do standalone (inclui node_modules mínimos e server.js).
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

# Migrations SQL: o bundler não copia .sql; colocamos num caminho previsível
# (o resolvedor de migrations procura em src/db/migrations sob o cwd).
COPY --from=builder /app/src/db/migrations ./src/db/migrations

USER nextjs
EXPOSE 3000

# server.js é o entrypoint gerado pelo Next standalone. As migrations rodam no
# boot via src/instrumentation.ts (register()).
CMD ["node", "server.js"]
