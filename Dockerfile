# syntax=docker/dockerfile:1

# Runtime memakai FrankenPHP (Caddy + PHP 8.5) agar cukup satu proses container.
FROM dunglas/frankenphp:1-php8.5-bookworm AS base

ENV COMPOSER_ALLOW_SUPERUSER=1

# Ekstensi PHP yang dibutuhkan aplikasi.
RUN install-php-extensions \
    bcmath \
    gd \
    intl \
    pcntl \
    pdo_pgsql \
    pgsql \
    zip

RUN printf 'memory_limit=256M\nupload_max_filesize=10M\npost_max_size=10M\nexpose_php=Off\nopcache.enable=1\nopcache.validate_timestamps=0\nopcache.memory_consumption=128\nopcache.max_accelerated_files=20000\nrealpath_cache_size=4096K\nrealpath_cache_ttl=600\n' \
    > /usr/local/etc/php/conf.d/zz-app.ini

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /app

# --- Dependensi PHP tanpa paket development ---
FROM base AS vendor

COPY composer.json composer.lock ./

RUN composer install \
    --no-dev \
    --no-interaction \
    --no-progress \
    --prefer-dist \
    --optimize-autoloader \
    --no-scripts

# --- Build aset frontend (butuh PHP + vendor untuk plugin Wayfinder) ---
FROM base AS assets

# Nama aplikasi dibaca Vite saat build aset (bukan saat runtime).
ARG VITE_APP_NAME=Sprintly

COPY --from=node:22-bookworm-slim /usr/local/bin/node /usr/local/bin/node
COPY --from=node:22-bookworm-slim /usr/local/lib/node_modules /usr/local/lib/node_modules

RUN ln -sf /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -sf /usr/local/lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

# Nilai dummy khusus build; tidak dipakai saat runtime.
ENV APP_ENV=production \
    APP_DEBUG=false \
    APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= \
    DB_CONNECTION=sqlite \
    SESSION_DRIVER=array \
    CACHE_STORE=array \
    QUEUE_CONNECTION=sync \
    VITE_APP_NAME=${VITE_APP_NAME}

COPY --from=vendor /app/vendor ./vendor
COPY . .

RUN php artisan package:discover --ansi \
    && npm ci --no-audit --no-fund \
    && npm run build \
    && rm -rf node_modules

# --- Image runtime final ---
FROM base AS runtime

ENV APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr \
    SERVER_NAME=:8080 \
    SERVER_ROOT=/app/public

COPY --from=assets /app /app
COPY docker/entrypoint.sh /usr/local/bin/app-entrypoint.sh

RUN chmod +x /usr/local/bin/app-entrypoint.sh \
    && mkdir -p \
        storage/framework/cache/data \
        storage/framework/sessions \
        storage/framework/views \
        storage/logs \
        bootstrap/cache \
    && chown -R www-data:www-data storage bootstrap/cache

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS http://127.0.0.1:8080/api/health >/dev/null || exit 1

ENTRYPOINT ["/usr/local/bin/app-entrypoint.sh"]
CMD ["frankenphp", "run", "--config", "/etc/frankenphp/Caddyfile"]
