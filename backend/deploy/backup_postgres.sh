#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/notiva}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/notiva_${TIMESTAMP}.dump"

mkdir -p "${BACKUP_DIR}"

# Uses PGHOST, PGPORT, PGUSER, PGDATABASE, and PGPASSWORD from the environment or .pgpass
pg_dump -Fc --no-owner --no-acl -f "${OUT_FILE}"

# Prune backups older than RETENTION_DAYS
find "${BACKUP_DIR}" -type f -name "notiva_*.dump" -mtime +"${RETENTION_DAYS}" -delete

echo "Backup written to ${OUT_FILE}"
