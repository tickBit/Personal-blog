FROM node:26.15.1-alpine3.25 AS build

WORKDIR /app

RUN npm install --global pnpm@10.30.3

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

ARG VITE_API_URL=
ARG VITE_FIRST_NAME
ARG VITE_LAST_NAME
ARG VITE_EMAIL

ENV VITE_API_URL=${VITE_API_URL}
ENV VITE_FIRST_NAME=${VITE_FIRST_NAME}
ENV VITE_LAST_NAME=${VITE_LAST_NAME}
ENV VITE_EMAIL=${VITE_EMAIL}

RUN pnpm build

FROM nginx:1.31.11-alpine-slim

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build --chown=nginx:nginx /app/dist /usr/share/nginx/html

RUN chown -R nginx:nginx /var/cache/nginx /var/run \
    && touch /var/run/nginx.pid \
    && chown nginx:nginx /var/run/nginx.pid

USER nginx

EXPOSE 8080
