FROM node:24-alpine AS base
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Télécharge la version de pnpm fixée par package.json.
RUN corepack install

FROM base AS dev
ENV CI=true
EXPOSE 3000
CMD ["sh", "-c", "pnpm install && pnpm dev --host 0.0.0.0"]

FROM base AS build
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY . .
RUN pnpm build

FROM node:24-alpine AS prod
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=build /app/.output ./.output
USER node
EXPOSE 3000
HEALTHCHECK --start-period=30s --interval=10s --timeout=5s \
    CMD wget --quiet --output-document=/dev/null http://127.0.0.1:3000/
CMD ["node", ".output/server/index.mjs"]
