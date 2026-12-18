FROM node:24-alpine
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY migrations ./migrations

ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_PATH=/app/data/avk_warehouse.db

EXPOSE 3000
CMD ["node", "src/server.ts"]
