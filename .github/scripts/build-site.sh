#!/usr/bin/env bash
# A test site of this pack, made from nothing, or started and checked again when it is there: Grafana's official image,
# pinned by digest, its data in a volume of its own, with analytics, the update checks and the news feed off, and its
# preinstalled plugins off (no download at its start: the drilldown apps and the advisor stay out, every data source
# type the image bundles stays in), so the site runs what the image holds and nothing else, the same at every run; its
# admin's password set through stdin (GRAFANA_ADMIN_PASSWORD, required, never on a command line, never printed); then,
# through its HTTP API (first-run.js), the TestData data source this pack's scenarios read, this pack's own fixtures,
# and what a run left behind removed.
#
#   bash .github/scripts/build-site.sh [13.3|12.4]     (or SITE=…)
set -euo pipefail
cd "$(dirname "$0")/../.."
SITE="${1:-${SITE:-13.3}}"
case "${SITE}" in
  13.3) IMAGE='docker.io/grafana/grafana:13.3.2@sha256:81556409ba48b2b922e0adb69a2511337d8ba7578f11962eefa6149a2d815101' ; PORT=8570 ;;
  12.4) IMAGE='docker.io/grafana/grafana:12.4.16@sha256:982fa6bf18cc38280a30bf08c3b673486067d4805b25a9d4756688a689a993c7' ; PORT=8571 ;;
  *) echo "No site ${SITE}: 13.3 or 12.4." ; exit 1 ;;
esac
NAME="grafana-steps-${SITE//./-}"
BASE="http://127.0.0.1:${PORT}"
[ -n "${GRAFANA_ADMIN_PASSWORD:-}" ] || { echo "GRAFANA_ADMIN_PASSWORD is not set: the site's admin takes it." ; exit 1 ; }

# Wait until an address of the site answers 200, for at most the seconds given.
answers() {
  local path="$1" seconds="$2" i code ;
  for i in $(seq 1 "$(( seconds * 2 ))") ; do
    code="$(curl -s -o /dev/null -w '%{http_code}' "${BASE}${path}" || true)" ;
    [ "${code}" = 200 ] && return 0 ;
    sleep 0.5 ;
  done
  echo "${BASE}${path} did not answer in ${seconds} s (last: ${code})." ;
  docker logs --tail 40 "${NAME}" ;
  return 1 ;
}

if docker inspect "${NAME}" > /dev/null 2>&1 ; then
  docker start "${NAME}" > /dev/null
  echo "Started ${NAME} again."
else
  docker run -d --name "${NAME}" -p "127.0.0.1:${PORT}:3000" -v "${NAME}-data:/var/lib/grafana" -e TZ=Etc/UTC \
    -e GF_ANALYTICS_REPORTING_ENABLED=false -e GF_ANALYTICS_CHECK_FOR_UPDATES=false \
    -e GF_ANALYTICS_CHECK_FOR_PLUGIN_UPDATES=false -e GF_NEWS_NEWS_FEED_ENABLED=false \
    -e GF_PLUGINS_PREINSTALL_DISABLED=true "${IMAGE}" > /dev/null
  VERSION="${IMAGE#*:}" ; echo "Started ${NAME} (Grafana ${VERSION%%@*}), its data in the volume ${NAME}-data."
fi
# Its own health check answers once its database is migrated (13.3's first start takes about 25 s).
answers /api/health 300
# The admin's password, given on the command's input: the same each time the site is built.
printf '%s' "${GRAFANA_ADMIN_PASSWORD}" | docker exec -i "${NAME}" grafana cli admin reset-admin-password --password-from-stdin > /dev/null
node .github/scripts/first-run.js "${BASE}" ready
echo "The site is ready at ${BASE}."
