# Local Jira stand-in for the demo profile. It serves synthetic SYN data only and is reachable on the
# internal network; it is never published to the host.

FROM node:26.13.1-alpine

WORKDIR /app
ENV NODE_ENV=production
ENV MOCK_JIRA_PORT=8081
ENV MOCK_JIRA_HOST=0.0.0.0

COPY apps/backend/mock-jira/server.mjs apps/backend/mock-jira/fixtures.mjs ./
USER node
EXPOSE 8081
CMD ["node", "server.mjs"]
