#!/usr/bin/env bash
# Remove a test site of this pack: its container and its volume (the image stays).
#   bash .github/scripts/remove-site.sh [13.3|12.4]
set -u
SITE="${1:-${SITE:-13.3}}"
NAME="grafana-steps-${SITE//./-}"
docker rm -f "${NAME}" > /dev/null 2>&1 && echo "Removed the container ${NAME}."
docker volume rm "${NAME}-data" > /dev/null 2>&1 && echo "Removed the volume ${NAME}-data."
exit 0
