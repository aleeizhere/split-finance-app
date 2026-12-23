FROM node:24-slim AS build
WORKDIR /app
RUN npm install -g pnpm@10.33.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .

# Both are baked in by `next build`: the rewrites use API_URL, the browser bundle
# uses NEXT_PUBLIC_SOCKET_URL. Changing either needs a new image.
ARG API_URL
ARG NEXT_PUBLIC_SOCKET_URL
RUN test -n "$API_URL" && test -n "$NEXT_PUBLIC_SOCKET_URL" \
  || (echo "API_URL and NEXT_PUBLIC_SOCKET_URL build args are required" && exit 1)
RUN API_URL="$API_URL" NEXT_PUBLIC_SOCKET_URL="$NEXT_PUBLIC_SOCKET_URL" pnpm build

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
# Cloud Run sets PORT; server.js reads it
CMD ["node", "server.js"]
