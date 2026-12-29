#!/bin/sh
# Builds the landing page, the docs (/docs) and the web app (/app) as plain files for one domain, in deploy/site/out.
# Usage: deploy/site/build.sh example.com, then deploy: cd deploy/site && bun install && bunx cf deploy out
# .github/workflows/site.yml does both for scrosync.com after a merge to main.
# The API is expected at https://api.<domain>. The legal name and the contact address of the landing page come from
# the environment or from apps/web/.env.local.
set -eu
cd "$(dirname "$0")/../.."
domain="${1:?usage: deploy/site/build.sh <domain>}"
site="https://$domain"
out=deploy/site/out

bun run --filter @scrosync/adapters build
SCROSYNC_WEB_BASE=/app EXPO_PUBLIC_SERVER_URL="https://api.$domain" bun run --filter @scrosync/app build --clear &
app=$!
NEXT_PUBLIC_DOCS_ORIGIN="$site" bun run --filter @scrosync/docs build &
docs=$!
NEXT_PUBLIC_SITE_URL="$site" NEXT_PUBLIC_APP_URL="$site/app" NEXT_PUBLIC_DOCS_URL="$site/docs" \
  bun run --filter @scrosync/web build &
web=$!
wait $app
wait $docs
wait $web

rm -rf "$out"
mkdir -p "$out/app"
cp -R apps/docs/out/. "$out"
# After the docs: the landing page owns / and the 404 page.
cp -R apps/web/out/. "$out"
cp -R apps/app/dist/. "$out/app"
cp deploy/site/_headers "$out"
# The streaming services page had another address until December 2026.
printf '/docs/svod /docs/streaming-services 301\n' > "$out/_redirects"
# The web app routes in the browser, so every screen gets its index page. Not /app/*: Cloudflare applies rewrites before
# it looks for files, so that would replace the scripts too.
for screen in $(cd apps/app/app && ls . '(tabs)' | sed -n 's/\.tsx$//; /^index$/d; /^[a-z][a-z-]*$/p'); do
  printf '/app/%s /app/ 200\n/app/%s/* /app/ 200\n' "$screen" "$screen"
done >> "$out/_redirects"
# Empty on purpose. The default rules of cf leave out every node_modules folder, and Expo keeps fonts and SQLite in one.
: > "$out/.assetsignore"
echo "Built $site in $out"
