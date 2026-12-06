# Atelino: Next.js production server (next start), run by docker-compose.yml behind Traefik.
# Not the "standalone" output: in Next 16.5 its server, bound to 0.0.0.0, treats the
# proxy's internal rewrites (/ -> /en/) as external requests and loops.

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# The public address goes into page metadata (social previews, canonical links) at build time.
# So do the optional search-engine ownership codes.
ARG SITE_URL=https://atelino.fr
ARG GOOGLE_SITE_VERIFICATION=
ARG BING_SITE_VERIFICATION=
ENV SITE_URL=$SITE_URL \
    GOOGLE_SITE_VERIFICATION=$GOOGLE_SITE_VERIFICATION \
    BING_SITE_VERIFICATION=$BING_SITE_VERIFICATION \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build && npm prune --omit=dev --no-audit --no-fund && rm -rf .next/cache && npm cache clean --force

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000
RUN addgroup -S atelino && adduser -S atelino -G atelino
COPY --from=build --chown=atelino:atelino /app/package.json /app/next.config.ts ./
COPY --from=build --chown=atelino:atelino /app/node_modules ./node_modules
COPY --from=build --chown=atelino:atelino /app/.next ./.next
COPY --from=build --chown=atelino:atelino /app/public ./public
USER atelino
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/ >/dev/null || exit 1
# Without -H, next start listens on every interface (Traefik reaches it on the "web" network).
CMD ["node_modules/.bin/next", "start"]
