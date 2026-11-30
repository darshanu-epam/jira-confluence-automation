FROM node:26.13.1-alpine AS build

WORKDIR /workspace
RUN npm install --global npm@11.20.0

COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci

COPY tsconfig.base.json biome.json ./
COPY apps/backend/tsconfig.json apps/backend/tsconfig.json
COPY packages/shared/tsconfig.json packages/shared/tsconfig.json
COPY apps/backend/src apps/backend/src
COPY apps/backend/migrations apps/backend/migrations
COPY packages/shared/src packages/shared/src
RUN npm run build --workspace @jira-confluence-automation/shared
RUN npm run build --workspace @jira-confluence-automation/backend
RUN npm prune --omit=dev --workspace @jira-confluence-automation/backend --workspace @jira-confluence-automation/shared

FROM node:26.13.1-alpine AS runtime

WORKDIR /workspace
ENV NODE_ENV=production
ENV PORT=3000

COPY --from=build /workspace/node_modules ./node_modules
COPY --from=build /workspace/apps/backend/package.json ./apps/backend/package.json
COPY --from=build /workspace/apps/backend/dist ./apps/backend/dist
COPY --from=build /workspace/apps/backend/migrations ./apps/backend/migrations
COPY --from=build /workspace/packages/shared/package.json ./packages/shared/package.json
COPY --from=build /workspace/packages/shared/dist ./packages/shared/dist

USER node
EXPOSE 3000
CMD ["node", "apps/backend/dist/server.js"]
