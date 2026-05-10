# Backend Dockerfile for TalkMe
FROM node:20-alpine AS base
WORKDIR /app/backend

RUN apk add --no-cache python3 make g++

# Install dependencies
FROM base AS deps
COPY backend/package.json backend/pnpm-lock.yaml* ./
RUN npm install -g pnpm && \
    pnpm install --frozen-lockfile

# Build stage
FROM deps AS builder
WORKDIR /app/backend
COPY backend . .
RUN pnpm build

# Runtime stage
FROM base AS runtime
COPY --from=builder /app/backend/dist ./dist
COPY --from=deps /app/backend/node_modules ./node_modules
COPY backend/prisma ./prisma
COPY backend/package.json ./package.json

RUN npm install -g pnpm

EXPOSE 5000
CMD ["node", "dist/server.js"]
