FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/game-core/package.json packages/game-core/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json

RUN npm ci

COPY . .
RUN npx prisma generate --schema apps/server/prisma/schema.prisma
RUN npm run build -w @label/server
RUN npm run build -w @label/web

FROM node:22-alpine
RUN apk add --no-cache openssl
WORKDIR /app
COPY --from=build /app /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8080
EXPOSE 8080

CMD ["sh", "-c", "npx prisma migrate deploy --schema apps/server/prisma/schema.prisma && npm run db:seed -w @label/server && node apps/server/dist/index.js"]
