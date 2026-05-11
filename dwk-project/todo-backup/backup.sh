#!/usr/bin/env bash
set -euo pipefail
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
BACKUP_FILE="/tmp/backup-${TIMESTAMP}.sql"
BUCKET="gs://${GCS_BUCKET}"
echo "[$(date -u +%FT%TZ)] Starting backup to ${BUCKET}..."
pg_dump "$DATABASE_URL" > "$BACKUP_FILE"
echo "[$(date -u +%FT%TZ)] Dump complete — $(du -sh $BACKUP_FILE | cut -f1)"
export GOOGLE_APPLICATION_CREDENTIALS=/secrets/key.json
gcloud auth activate-service-account --key-file=/secrets/key.json --quiet 2>/dev/null
gsutil cp "$BACKUP_FILE" "${BUCKET}/backup-${TIMESTAMP}.sql"
echo "[$(date -u +%FT%TZ)] Uploaded: backup-${TIMESTAMP}.sql"
COUNT=$(gsutil ls "$BUCKET" | wc -l)
if [ "$COUNT" -gt 7 ]; then
  gsutil ls "$BUCKET" | sort | head -n "-7" | xargs gsutil rm
fi
echo "[$(date -u +%FT%TZ)] Done."
