#!/usr/bin/env bash
#
# Nightly Firestore export.
#
# A board with no backup is one careless delete away from being nothing. This
# writes a full export to Cloud Storage and prunes anything older than 30 days.
#
# One-time setup:
#   gcloud auth login
#   gcloud config set project bits-car-pooling-2026
#   gsutil mb -l asia-south1 gs://bits-car-pooling-backups
#   gsutil lifecycle set lifecycle.json gs://bits-car-pooling-backups
#
# Run it:
#   ./scripts/backup-firestore.sh
#
# Schedule it (cron, 2am IST):
#   0 2 * * * /path/to/bits-carpool/scripts/backup-firestore.sh >> /var/log/carpool-backup.log 2>&1

set -euo pipefail

PROJECT="${FIREBASE_PROJECT:-bits-car-pooling-2026}"
BUCKET="${BACKUP_BUCKET:-gs://bits-car-pooling-backups}"
STAMP="$(date -u +%Y-%m-%dT%H-%M-%SZ)"
DEST="${BUCKET}/firestore/${STAMP}"

echo "[backup] exporting ${PROJECT} → ${DEST}"
gcloud firestore export "${DEST}" \
  --project="${PROJECT}" \
  --collection-ids=rides,users,rideRequests,incidents,announcements

echo "[backup] done. Kept: $(gsutil ls -r "${BUCKET}/firestore" | wc -l) objects"
