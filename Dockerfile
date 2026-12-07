# Stage 1: Build Vite + React + Three.js Frontend
FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci
COPY tsconfig.json vite.config.ts index.html ./
COPY src ./src
RUN npm run build

# Stage 2: Production Server (Express API + Static SPA + Persistent Storage)
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8787

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev
COPY server ./server
COPY db ./db
COPY --from=builder /app/dist ./dist

RUN mkdir -p /app/storage/uploads /app/storage/models
VOLUME ["/app/storage"]

EXPOSE 8787
CMD ["node", "server/index.mjs"]

