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
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 \
    ORIGIN_VERIFY_SECRET= \
    ASSET_SERVICE_URL=http://asset-service:3001 \
    MAINTENANCE_SERVICE_URL=http://maintenance-service:3002 \
    NOTIFICATION_SERVICE_URL=http://notification-service:3003
EXPOSE 80
