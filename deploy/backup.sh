#!/bin/sh
# Enregistre la base dans /backups, puis retire les sauvegardes trop anciennes.
# Un échec ne retire rien.
set -eu
umask 077

file="/backups/givre-$(date -u +%Y-%m-%d-%H%M%S).dump"
trap 'rm -f "$file.tmp"' EXIT

pg_dump --format=custom --file="$file.tmp"
mv "$file.tmp" "$file"
find /backups -name 'givre-*.dump' -mtime "+$BACKUP_DAYS" -delete
echo "Sauvegarde enregistrée : $(basename "$file")"
