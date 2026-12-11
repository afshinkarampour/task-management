
# Stage 1: Build the application
FROM node:24-bookworm-slim AS builder

WORKDIR /app

# Install all dependencies required for building
COPY package.json package-lock.json ./
RUN npm ci

# Copy source code and project configuration
COPY . .

ENV DATABASE_URL="postgresql://postgres:postgres@localhost:5432/task_manager?schema=public"

# Generate Prisma Client and compile NestJS
RUN npm run build


# Stage 2: Production runtime
FROM node:24-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Install production dependencies only
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy compiled application and generated Prisma Client
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/generated ./generated

# Run as the non-root user provided by the Node image
USER node

EXPOSE 3000

CMD ["node", "dist/src/main.js"]
