# Multi-stage build for TalkMe
FROM node:20-alpine AS base
WORKDIR /app

# Install system dependencies
RUN apk add --no-cache python3 make g++ sqlite3

# Stage 1: Dependencies
FROM base AS deps
COPY package.json pnpm-lock.yaml* ./
RUN npm install -g pnpm && \
    pnpm install --frozen-lockfile

# Stage 2: Build frontend
FROM base AS builder-frontend
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Stage 3: Build backend
FROM base AS builder-backend
WORKDIR /app/backend
COPY backend/package.json backend/pnpm-lock.yaml* ./
RUN npm install -g pnpm && \
    pnpm install --frozen-lockfile
COPY backend . .
RUN pnpm build

# Stage 4: Runtime - Frontend
FROM node:20-alpine AS runtime-frontend
WORKDIR /app
RUN npm install -g pnpm
COPY --from=builder-frontend /app/.next ./.next
COPY --from=builder-frontend /app/public ./public
COPY --from=builder-frontend /app/package.json ./package.json
COPY --from=deps /app/node_modules ./node_modules

EXPOSE 3000
CMD ["pnpm", "start"]

# Stage 5: Runtime - Backend
FROM node:20-alpine AS runtime-backend
WORKDIR /app/backend
RUN npm install -g pnpm
COPY --from=builder-backend /app/backend/dist ./dist
COPY --from=builder-backend /app/backend/package.json ./package.json
COPY --from=deps /app/backend/node_modules ./node_modules
COPY backend/prisma ./prisma

EXPOSE 5000
CMD ["node", "dist/server.js"]
