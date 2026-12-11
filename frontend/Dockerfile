FROM node:26.14.0-trixie-slim AS build

WORKDIR /app

ARG VITE_FIRST_NAME
ARG VITE_LAST_NAME
ARG VITE_EMAIL
ARG VITE_API_URL

ENV VITE_FIRST_NAME=$VITE_FIRST_NAME \
    VITE_LAST_NAME=$VITE_LAST_NAME \
    VITE_EMAIL=$VITE_EMAIL \
    VITE_API_URL=$VITE_API_URL

RUN npm install --global pnpm@10.30.3

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

RUN pnpm build

FROM nginx:1.31.10-trixie

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build --chown=nginx:nginx /app/dist /usr/share/nginx/html

RUN chown -R nginx:nginx /var/cache/nginx /var/run \
    && touch /var/run/nginx.pid \
    && chown nginx:nginx /var/run/nginx.pid

USER nginx

EXPOSE 8080
