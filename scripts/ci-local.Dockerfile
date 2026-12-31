ARG PLAYWRIGHT_IMAGE
FROM node:24-bookworm-slim AS node
FROM docker:29-cli AS docker
FROM ${PLAYWRIGHT_IMAGE}
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=docker /usr/local/bin/docker /usr/local/bin/docker
COPY --from=docker /usr/local/libexec/docker/cli-plugins/docker-compose /usr/local/libexec/docker/cli-plugins/docker-compose
RUN apt-get update \
    && apt-get install -y --no-install-recommends jq \
    && rm -rf /var/lib/apt/lists/*
ENV CI=true HUSKY=0 NEXT_TELEMETRY_DISABLED=1 HOME=/tmp/ci-home NODE_OPTIONS=--dns-result-order=ipv4first
WORKDIR /workspace
COPY --chown=1001:1001 . .
RUN npm install --global "$(node -p 'require("./package.json").packageManager')" \
    && mkdir -p "$HOME" /results \
    && chown 1001:1001 "$HOME" /results /workspace
USER 1001:1001
RUN touch apps/api/test/.env.test
RUN --mount=type=cache,target=/pnpm/store,uid=1001,gid=1001 \
    pnpm install --frozen-lockfile --store-dir=/pnpm/store --package-import-method=copy \
    && pnpm --filter api exec prisma generate
