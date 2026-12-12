#!/bin/sh
# Nightly backup: database dump + uploaded receipt photos, keeps the last 14 days.
#
# Usage: sh backup.sh /path/to/truongthon-supabase /path/to/backups
# Cron (02:30 every night):
#   30 2 * * * sh /path/to/truong-thon/deploy/vps/backup.sh /path/to/truongthon-supabase /path/to/backups >> /var/log/truongthon-backup.log 2>&1
set -eu

SUPABASE_DIR="$1"
BACKUP_DIR="$2"
KEEP_DAYS="${KEEP_DAYS:-14}"
DB_CONTAINER="${DB_CONTAINER:-supabase-db}"
stamp=$(date +%Y%m%d-%H%M)

mkdir -p "$BACKUP_DIR"
docker exec "$DB_CONTAINER" pg_dump -h localhost -U supabase_admin -d postgres -Fc \
  > "$BACKUP_DIR/db-$stamp.dump"
tar -czf "$BACKUP_DIR/storage-$stamp.tar.gz" -C "$SUPABASE_DIR/volumes" storage

find "$BACKUP_DIR" -name 'db-*.dump' -mtime +"$KEEP_DAYS" -delete
find "$BACKUP_DIR" -name 'storage-*.tar.gz' -mtime +"$KEEP_DAYS" -delete
echo "$(date) backup ok: db-$stamp.dump storage-$stamp.tar.gz"
