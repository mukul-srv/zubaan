# syntax=docker/dockerfile:1.7
#
# Zubaan: a static React app served by unprivileged nginx on port 3000.
#   build    - installs exact dependencies (npm cache kept between builds), type-checks, bundles, and gzips the
#              bundle ahead of time so nginx serves .gz files without compressing on every request.
#   runtime  - nginx as a non-root user, read-only friendly, about 20 MB; only the built files are copied in.
# Starts with no .env and no keys. Build: `docker compose up --build`  ->  http://localhost:3000

ARG NODE_VERSION=24
ARG NGINX_VERSION=1.28

FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
ENV CI=true \
    npm_config_fund=false \
    npm_config_audit=false \
    npm_config_update_notifier=false

# Dependencies first: this layer is reused until package*.json change. The npm cache mount survives rebuilds and
# a flaky network gets three tries, each reusing what was already downloaded.
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    for i in 1 2 3; do npm ci --prefer-offline --no-audit --no-fund && exit 0; echo "npm ci retry $i"; sleep 3; done; exit 1

# Only what the web build reads (see .dockerignore), so docs or native-app edits do not bust the cache.
COPY index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json ./
COPY public ./public
COPY src ./src

# Optional build-time settings. VITE_* values end up in the public JavaScript: never put a real key here
# for a public deployment (keys can be entered in the app's Settings instead).
ARG VITE_GROQ_API_KEY=""
ARG VITE_OPENAI_API_KEY=""
ARG VITE_DEFAULT_LLM_PROVIDER="none"
# Only CI sets these: VITE_E2E compiles in the fake-voice seam for browser tests; VITE_PUBLIC_URL is the hosted address.
ARG VITE_E2E=""
ARG VITE_PUBLIC_URL=""
ARG GIT_SHA="dev"
ENV VITE_GROQ_API_KEY=$VITE_GROQ_API_KEY \
    VITE_OPENAI_API_KEY=$VITE_OPENAI_API_KEY \
    VITE_DEFAULT_LLM_PROVIDER=$VITE_DEFAULT_LLM_PROVIDER \
    VITE_E2E=$VITE_E2E \
    VITE_PUBLIC_URL=$VITE_PUBLIC_URL

RUN npm run build \
 && printf '{"app":"zubaan","sha":"%s","built":"%s"}\n' "$GIT_SHA" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > dist/version.json \
 && find dist -type f \( -name '*.js' -o -name '*.css' -o -name '*.html' -o -name '*.svg' -o -name '*.json' -o -name '*.webmanifest' \) \
      -size +1k -exec gzip -9 -k -n {} +

FROM nginxinc/nginx-unprivileged:${NGINX_VERSION}-alpine AS runtime
ARG GIT_SHA="dev"
LABEL org.opencontainers.image.title="Zubaan" \
      org.opencontainers.image.description="Spoken work agreements with voice consent and a tamper-evident account, in 14 Indian languages" \
      org.opencontainers.image.source="https://github.com/mukul-srv/zubaan" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.revision="${GIT_SHA}"
COPY --chown=101:101 nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build --chown=101:101 /app/dist /usr/share/nginx/html
USER 101
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/healthz || exit 1
