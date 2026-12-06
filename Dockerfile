# Stage 1: Build Vite React frontend
FROM node:22-alpine AS frontend-builder
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

WORKDIR /app
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml* ./
RUN pnpm install --frozen-lockfile

COPY index.html tsconfig.json tailwind.config.js postcss.config.js vite.config.mts ./
COPY public ./public
COPY src ./src
RUN pnpm run build

# Stage 2: Combined FastAPI + static frontend runtime
FROM python:3.12-slim AS runner
WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PORT=3175

COPY server/requirements.txt ./server/requirements.txt
RUN pip install --no-cache-dir -r ./server/requirements.txt

COPY server ./server
COPY --from=frontend-builder /app/dist ./dist

RUN mkdir -p /app/prisma \
    && addgroup --system --gid 1001 appgroup \
    && adduser --system --uid 1001 --ingroup appgroup appuser \
    && chown -R appuser:appgroup /app

USER appuser

EXPOSE 3175

CMD ["uvicorn", "server.combined:app", "--host", "0.0.0.0", "--port", "3175"]
