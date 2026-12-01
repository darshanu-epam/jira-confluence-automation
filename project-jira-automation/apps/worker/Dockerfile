FROM node:26.13.1-alpine AS build

WORKDIR /workspace
RUN npm install --global npm@11.20.0

COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci

COPY tsconfig.base.json biome.json ./
COPY apps/worker/tsconfig.json apps/worker/tsconfig.json
COPY packages/shared/tsconfig.json packages/shared/tsconfig.json
COPY apps/worker/src apps/worker/src
COPY packages/shared/src packages/shared/src
# The worker compiles the backend job modules and everything they import, so the backend source tree
# is copied in full. Copying only part of it breaks the build when a job imports another module.
COPY apps/backend/src apps/backend/src
RUN npm run build --workspace @jira-confluence-automation/shared
RUN npm run build --workspace @jira-confluence-automation/worker
RUN npm prune --omit=dev --workspace @jira-confluence-automation/worker --workspace @jira-confluence-automation/shared

FROM node:26.13.1-alpine AS runtime

WORKDIR /workspace
ENV NODE_ENV=production
ENV HEALTH_PORT=3001

COPY --from=build /workspace/node_modules ./node_modules
COPY --from=build /workspace/apps/worker/package.json ./apps/worker/package.json
COPY --from=build /workspace/apps/worker/package.json ./apps/worker/package.json
COPY --from=build /workspace/apps/worker/dist ./apps/worker/dist
COPY --from=build /workspace/packages/shared/package.json ./packages/shared/package.json
COPY --from=build /workspace/packages/shared/dist ./packages/shared/dist

# Artifact output folder: owned by the runtime user so the metrics artifact can be written. Named
# volumes copy this ownership when first created.
RUN mkdir -p /artifacts && chown node:node /artifacts
VOLUME ["/artifacts"]

USER node
EXPOSE 3001
CMD ["node", "apps/worker/dist/worker/src/cli.js"]