# syntax=docker/dockerfile:1
# MediFind API. Build context: src/   (docker build -f docker/backend.Dockerfile src)
#   --target runtime    the API itself (default)
#   --target migrator   applies database migrations and seeds accounts

FROM node:22-alpine AS base
RUN apk add --no-cache openssl
WORKDIR /app

# 1. Build: every dependency, TypeScript compiled to JavaScript
FROM base AS build
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY backend/ ./
RUN npx prisma generate && npm run build

# 2. Production dependencies only
FROM base AS deps
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# 3. Migrator: the Prisma CLI and the seed scripts, which the API must not carry
FROM deps AS migrator
ENV NODE_ENV=production HOME=/tmp
RUN npm install --no-save --no-audit --no-fund prisma@5.22.0 \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx \
  && mkdir -p logs && chown node:node logs && chown -R node:node node_modules/@prisma/engines node_modules/prisma
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/dist ./dist
COPY backend/prisma ./prisma
COPY version.json ./version.json
USER 1000
CMD ["node", "node_modules/prisma/build/index.js", "migrate", "deploy"]

# 4. Runtime: small, and runs as a user without root rights
FROM base AS runtime
ENV NODE_ENV=production
# npm is only needed to install; leaving it out removes its known vulnerabilities
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx \
  && mkdir -p uploads logs && chown node:node uploads logs
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/dist ./dist
COPY version.json ./version.json
ARG GIT_SHA=local
ENV GIT_SHA=$GIT_SHA
USER 1000
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/src/server.js"]
