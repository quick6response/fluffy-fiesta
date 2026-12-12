FROM node:24-bookworm-slim AS toolchain
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package*.json prisma.config.ts ./
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN npm ci --no-audit --no-fund

FROM toolchain AS migrate
COPY prisma/migrations ./prisma/migrations
COPY docker/runtime-role.mjs ./docker/
USER node
CMD ["sh", "-ec", "./node_modules/.bin/prisma migrate deploy && node docker/runtime-role.mjs"]

FROM toolchain AS build
COPY tsconfig*.json nest-cli.json ./
COPY src ./src
RUN npm run build

FROM toolchain AS dependencies
RUN npm prune --omit=dev --ignore-scripts --no-audit --no-fund

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=build /app/package.json ./
COPY --from=build /app/dist ./dist
USER node
CMD ["node", "dist/main.js"]
