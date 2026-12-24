#!/bin/sh
set -e

if [ "$1" = 'frankenphp' ]; then
    if [ "$APP_ENV" = 'dev' ]; then
        composer install --no-interaction --no-progress --prefer-dist
    fi

    php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration
fi

exec docker-php-entrypoint "$@"
