#!/usr/bin/env bash
# Runs on the machine of api.scrosync.com, from the checkout there. scrosync-update.timer starts it every three minutes.
# Starts the newest image that .github/workflows/server.yml published. The database is copied first, because a new
# version may change its tables. A version that does not answer within a minute is replaced by the one before it and is
# not tried again; the copy of the database is not put back by itself.
#
# Look for a new version now:  sudo systemctl start scrosync-update
# Stay on this version:        sudo systemctl stop scrosync-update.timer
#
# This never changes the checkout or .env, so a leaked registry cannot run commands on the machine. When a version needs
# a new setting, change them by hand before the merge.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
published=ghcr.io/scrosync/scrosync-server:main
state="${STATE_DIRECTORY:?run: sudo systemctl start scrosync-update}"

revision() { docker inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$1"; }

# Starts scrosync-server:live, the name in SCROSYNC_SERVER_IMAGE, and waits until /healthz contains $1.
start() {
  docker compose up -d --no-build --pull never server
  for _ in {1..30}; do
    if docker compose exec -T db wget -qO- -T 2 http://server:8080/healthz 2>/dev/null | grep -F "$1"; then return; fi
    sleep 2
  done
  return 1
}

# The privacy policy promises that a deleted account is gone from these copies within 30 days, also without a new version.
mkdir -p "$state/backups"
find "$state/backups" -type f -mtime +28 -delete

docker pull -q "$published" >/dev/null
new="$(revision "$published")"
if [ "$new" = "$(revision scrosync-api)" ] || [ "$new" = "$(cat "$state/failed" 2>/dev/null)" ]; then exit 0; fi

copy="$state/backups/$(date -u +%Y%m%dT%H%M%SZ).dump"
docker compose exec -T db pg_dump -U scrosync -Fc scrosync > "$copy.part"
mv "$copy.part" "$copy"

docker tag "$(docker inspect -f '{{.Image}}' scrosync-api)" scrosync-server:previous
docker tag "$published" scrosync-server:live
echo "Starting $new"
if ! start "$new"; then
  echo "$new does not answer. Starting the version before it. Database copy: $copy" >&2
  echo "$new" > "$state/failed"
  docker tag scrosync-server:previous scrosync-server:live
  start '"ok"'
  exit 1
fi

# Keep at most ten database copies, and of the images only the running one and the one before it.
printf '%s\n' "$state"/backups/*.dump | head -n -10 | xargs -r rm --
docker image prune -f --filter label=org.opencontainers.image.title=scrosync-server >/dev/null
