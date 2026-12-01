# Build the React bundle with the workspace's own build script (type-check, Vite build, and the
# bundle credential scan), then serve it with nginx. /api is proxied to the backend on the same
# origin, so the browser never talks to the backend directly.

FROM node:26.13.1-alpine AS build

WORKDIR /workspace
RUN npm install --global npm@11.20.0

COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY apps/frontend/package.json apps/frontend/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci

COPY tsconfig.base.json biome.json ./
COPY packages/shared/tsconfig.json packages/shared/tsconfig.json
COPY packages/shared/src packages/shared/src
COPY apps/frontend apps/frontend
RUN npm run build --workspace @jira-confluence-automation/shared
RUN npm run build --workspace @jira-confluence-automation/frontend

FROM nginx:1.29.4-alpine AS runtime

COPY apps/frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/apps/frontend/dist /usr/share/nginx/html

EXPOSE 80
