#!/bin/sh
set -e

cd /app

mkdir -p \
    storage/framework/cache/data \
    storage/framework/sessions \
    storage/framework/views \
    storage/logs \
    bootstrap/cache \
    public/uploads/avatars

if [ "$(id -u)" = "0" ]; then
    chown -R www-data:www-data storage bootstrap/cache public/uploads 2>/dev/null || true
fi

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
    php artisan migrate --force
fi

if [ "${OPTIMIZE:-false}" = "true" ]; then
    php artisan optimize
fi

exec "$@"
