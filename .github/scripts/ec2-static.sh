#!/usr/bin/env bash
# Publishes a static website (web app + APK download) to the EC2 server (3.7.211.236, behind Cloudflare).
# The same script is in the dawadash-RetailerRider repo (.github/scripts/ec2-static.sh): keep the two the same.
#
#   ec2-static.sh <domain> <stage-dir> [check-path]
#
#   domain      site made once on the server with:  sudo newsite <domain> static   (Nginx serves <site>/public)
#   stage-dir   the files to serve
#   check-path  file that must answer 200 on the server after the switch (default /index.html)
#
# Needs: secret EC2_SSH_KEY, variables EC2_HOST and EC2_KNOWN_HOSTS. Layout on the server:
#   /var/www/<domain>/releases/<time>-<sha>/   last 3 kept      /var/www/<domain>/public -> the live release
# The switch is one rename of the public link, so visitors never see half a release. If the check fails the
# link goes back to the previous release and the step fails.
set -euo pipefail
DOMAIN=$1; STAGE=$2; CHECK=${3:-/index.html}
: "${EC2_HOST:?GitHub variable EC2_HOST is not set}"; : "${EC2_SSH_KEY:?GitHub secret EC2_SSH_KEY is not set}"
: "${EC2_KNOWN_HOSTS:?GitHub variable EC2_KNOWN_HOSTS is not set}"
test -f "$STAGE/index.html" || { echo "No index.html in $STAGE"; exit 1; }

# Every app page checks for a newer release when it opens (see newest-version.js). Last in <body>, so it sees the page's scripts.
python3 - "$STAGE" "$(dirname "$0")/newest-version.js" <<'PY'
import pathlib, sys
script = '<script>' + pathlib.Path(sys.argv[2]).read_text('utf-8').strip() + '</script></body>'
pages = [p for p in pathlib.Path(sys.argv[1]).rglob('*.html') if '_expo/static/js/web/' in p.read_text('utf-8')]
assert pages, 'no app page found'
for p in pages:
    html = p.read_text('utf-8')
    assert html.count('</body>') == 1, p
    p.write_text(html.replace('</body>', script), 'utf-8')
print(f'Newest-version check added to {len(pages)} page(s)')
PY

umask 077
mkdir -p ~/.ssh
printf '%s\n' "$EC2_SSH_KEY" > ~/.ssh/ec2_deploy
printf '%s\n' "$EC2_KNOWN_HOSTS" > ~/.ssh/known_hosts
SSH=(ssh -i ~/.ssh/ec2_deploy -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes "deploy@$EC2_HOST")

SITE=/var/www/$DOMAIN
REL=releases/$(date -u +%Y%m%d%H%M%S)-${GITHUB_SHA:0:7}
echo "Uploading $STAGE to $DOMAIN:$REL"
tar czf - -C "$STAGE" . | "${SSH[@]}" "test -d $SITE || { echo 'Site $SITE is missing: run sudo newsite $DOMAIN static on the server'; exit 1; }; mkdir -p $SITE/$REL && tar xzf - -C $SITE/$REL && chmod -R a+rX $SITE/$REL"

"${SSH[@]}" bash -s -- "$DOMAIN" "$SITE" "$REL" "$CHECK" <<'REMOTE'
set -euo pipefail
DOMAIN=$1; SITE=$2; REL=$3; CHECK=$4
cd "$SITE"
# newsite makes public/ a real folder (with a placeholder page): keep it once as releases/initial.
if [ -d public ] && [ ! -L public ]; then mkdir -p releases && mv public releases/initial; fi
PREV=$(readlink public 2>/dev/null || true)
ln -sfn "$REL" public.next && mv -T public.next public
code=$(curl -s -o /dev/null -w '%{http_code}' -H "Host: $DOMAIN" "http://127.0.0.1$CHECK" || true)
if [ "$code" != 200 ]; then
  echo "Check $CHECK answered $code"
  if [ -n "$PREV" ]; then ln -sfn "$PREV" public.next && mv -T public.next public; echo "Rolled back to $PREV"; fi
  exit 1
fi
echo "LIVE: https://$DOMAIN -> $REL (check $CHECK = 200)"
ls -1dt releases/*/ | grep -v '/initial/$' | tail -n +4 | xargs -r rm -rf
REMOTE
