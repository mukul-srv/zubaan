# syntax=docker/dockerfile:1

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_GROQ_API_KEY=""
ARG VITE_OPENAI_API_KEY=""
ARG VITE_DEFAULT_LLM_PROVIDER="none"
# Only CI sets these: VITE_E2E enables the fake-voice test seam for browser tests; VITE_PUBLIC_URL is the hosted address.
ARG VITE_E2E=""
ARG VITE_PUBLIC_URL=""
ENV VITE_GROQ_API_KEY=$VITE_GROQ_API_KEY \
    VITE_OPENAI_API_KEY=$VITE_OPENAI_API_KEY \
    VITE_DEFAULT_LLM_PROVIDER=$VITE_DEFAULT_LLM_PROVIDER \n    VITE_E2E=$VITE_E2E \n    VITE_PUBLIC_URL=$VITE_PUBLIC_URL
RUN npm run build

FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1
CMD ["nginx", "-g", "daemon off;"]
