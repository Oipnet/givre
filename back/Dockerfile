FROM dunglas/frankenphp:1-php8.5 AS base
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends unzip \
    && rm -rf /var/lib/apt/lists/* \
    && install-php-extensions @composer pdo_pgsql
COPY docker/php.ini $PHP_INI_DIR/conf.d/givre.ini
COPY docker/Caddyfile /etc/frankenphp/Caddyfile
COPY --chmod=755 docker/entrypoint.sh /usr/local/bin/givre-entrypoint
ENV COMPOSER_ALLOW_SUPERUSER=1
ENTRYPOINT ["givre-entrypoint"]
CMD ["frankenphp", "run", "--config", "/etc/frankenphp/Caddyfile", "--adapter", "caddyfile"]
HEALTHCHECK --start-period=120s --interval=10s --timeout=5s \
    CMD curl --fail --silent --show-error --output /dev/null http://127.0.0.1:8080/api/health

FROM base AS dev
ENV APP_ENV=dev
RUN mv "$PHP_INI_DIR/php.ini-development" "$PHP_INI_DIR/php.ini"

FROM base AS prod
ENV APP_ENV=prod APP_DEBUG=0 FRANKENPHP_CONFIG="worker ./public/index.php"
RUN mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"
COPY composer.json composer.lock symfony.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --no-interaction --no-progress --prefer-dist
COPY . .
RUN composer dump-autoload --no-dev --classmap-authoritative \
    && composer dump-env prod \
    && php bin/console cache:warmup \
    && php bin/console assets:install public \
    && mkdir -p /data /config \
    && chown -R www-data:www-data var /data /config
USER www-data
