FROM node:22-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY infra/package.json infra/
RUN npm ci -w @movie-night/api -w @movie-night/web --include-workspace-root
COPY apps apps
RUN npm run build -w @movie-night/api -w @movie-night/web \
  && npm ci -w @movie-night/api --omit=dev

FROM node:22-alpine
ENV NODE_ENV=production \
  NODE_EXTRA_CA_CERTS=/etc/ssl/rds-global-bundle.pem \
  WEB_ROOT=/repo/apps/web/dist
ADD --chmod=644 https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem /etc/ssl/rds-global-bundle.pem
WORKDIR /repo/apps/api
COPY --from=build /repo/node_modules /repo/node_modules
COPY --from=build /repo/apps/web/dist /repo/apps/web/dist
COPY --from=build /repo/apps/api/package.json ./
COPY --from=build /repo/apps/api/dist dist
COPY --from=build /repo/apps/api/drizzle drizzle
USER node
EXPOSE 4000
CMD ["sh", "-c", "node dist/db/migrate.js && exec node dist/server.js"]
