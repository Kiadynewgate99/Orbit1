FROM php:8.2-apache

# Dependances : extension PDO MySQL + client mysql (entrypoint, import schema)
RUN apt-get update \
 && apt-get install -y --no-install-recommends default-mysql-client \
 && docker-php-ext-install pdo_mysql \
 && a2enmod rewrite \
 && printf '<Directory /var/www/html>\nAllowOverride All\nRequire all granted\n</Directory>\nServerName localhost\n' >> /etc/apache2/apache2.conf \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /var/www/html
COPY . /var/www/html

RUN mkdir -p uploads/users uploads/clubs uploads/imports backups \
 && chown -R www-data:www-data uploads backups \
 && chmod -R 775 uploads backups

COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 80
ENTRYPOINT ["/entrypoint.sh"]
CMD ["apache2-foreground"]
