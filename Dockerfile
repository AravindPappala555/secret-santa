FROM node:20-alpine

LABEL org.opencontainers.image.title="secret-santa" \
      org.opencontainers.image.description="Secret Santa puzzle site (Node, answers checked server-side)"

ENV NODE_ENV=production PORT=8080
WORKDIR /app

# No dependencies, so there is no npm install step.
COPY server ./server
COPY public ./public

USER node
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health || exit 1

CMD ["node", "server/server.js"]
