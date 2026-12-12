# Build stage: compiles the Angular SPA.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Runtime stage: Nginx serves the SPA and forwards /api to the services.
FROM nginx:1.30-alpine
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html
# Nginx workers must read the files whatever permissions they had in the build context.
RUN chmod -R a+rX /usr/share/nginx/html /etc/nginx/templates
# NGINX_ENTRYPOINT_LOCAL_RESOLVERS makes the image export NGINX_LOCAL_RESOLVERS (the container's DNS).
# AUTH_MODE (demo | entra) and ENTRA_* reach the SPA through /config.json.
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 \
    ORIGIN_VERIFY_SECRET= \
    ASSET_SERVICE_URL=http://asset-service:3001 \
    MAINTENANCE_SERVICE_URL=http://maintenance-service:3002 \
    NOTIFICATION_SERVICE_URL=http://notification-service:3003 \
    AUTH_MODE=demo \
    ENTRA_CLIENT_ID=5874f4fd-63de-4cc6-9c3f-22e645852815 \
    ENTRA_TENANT_ID=752c90c6-213c-4c0e-9f42-527bc610cef5 \
    ENTRA_API_SCOPE=api://5874f4fd-63de-4cc6-9c3f-22e645852815/access_as_user
EXPOSE 80
