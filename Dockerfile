FROM node:22-alpine

WORKDIR /app

COPY server/package.json ./server/package.json
RUN cd /app/server && npm install --omit=dev --no-audit --no-fund

COPY server/ ./server/
COPY site/ ./site/

ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

CMD ["node", "/app/server/index.mjs"]
