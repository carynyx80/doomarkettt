# DOOMARKET api image. Build from the REPO ROOT (the api depends on workspace packages):
#   docker build -f apps/api/Dockerfile -t doomarket-api .
#   docker run --env-file .env -p 4000:4000 doomarket-api
# (On Railway, railway.json uses Nixpacks by default; to use this file instead set the builder to
#  DOCKERFILE with dockerfilePath "apps/api/Dockerfile".)
FROM node:22-slim

# openssl: required by the Prisma query engine
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
RUN corepack enable

WORKDIR /app
COPY . .

RUN pnpm install --frozen-lockfile=false --prod=false \
  && pnpm --filter @doomarket/shared build \
  && pnpm --filter @doomarket/token build \
  && pnpm --filter @doomarket/api build

ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

# Applies pending Prisma migrations, then starts the server.
CMD ["pnpm", "--filter", "@doomarket/api", "start"]
