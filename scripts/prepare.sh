#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-only
# Run from the extracted linux-amd64 release. This never starts or resets a Planet.
set -eu
cd "$(dirname "$0")/.."
test "$(uname -sm)" = 'Linux x86_64' || { echo 'Linux x86_64 is required.' >&2; exit 1; }
test -f .env && grep -qx 'ACCEPT_ZEROTIER_SOURCE_LICENSE=yes' .env || {
  echo 'Read docs/LICENSING.md and confirm eligibility in .env before installing.' >&2; exit 1;
}
image=planet-modern-ui:2026.12.21-amd64
grep -qx "PLANET_IMAGE=$image" .env || { echo "Set PLANET_IMAGE=$image in .env" >&2; exit 1; }
sha256sum -c runtime.sha256
docker image load -i runtime.tar.gz
test "$(docker image inspect --format '{{.Id}}' "$image")" = "$(cat runtime.id)"
deb=zerotier-one_1.16.2_amd64.deb
url=https://download.zerotier.com/debian/bookworm/pool/main/z/zerotier-one/$deb
pkg=f8927407ab99f8ac93e2ceb177f414912c24d6ca158fd65d333e7c68f0355376
bin=f1d57895144065ce963292f658f9eac4375c42013ccdf083e37124097b612334
mkdir -p core
tmp=$(mktemp -d ./core/.prepare.XXXXXXXX)
trap 'rm -f "$tmp/deb" "$tmp/one" && rmdir "$tmp"' EXIT
if [ -f core/zerotier-one ]; then
  printf '%s  %s\n' "$bin" core/zerotier-one | sha256sum -c -
  test -x core/zerotier-one
else
  if [ -f "$deb" ]; then
    cp "$deb" "$tmp/deb"
  else
    curl --fail --location --proto '=https' --proto-redir '=https' --retry 3 --max-time 180 "$url" -o "$tmp/deb"
  fi
  printf '%s  %s\n' "$pkg" "$tmp/deb" | sha256sum -c -
  docker run --rm -i --pull never --network none --read-only --cap-drop ALL \
    --security-opt no-new-privileges --tmpfs /tmp:rw,noexec,nosuid,size=64m \
    --entrypoint /bin/sh "$image" -ec 'cat >/tmp/zt.deb
      dpkg-deb -x /tmp/zt.deb /tmp/pkg
      cat /tmp/pkg/usr/sbin/zerotier-one' < "$tmp/deb" > "$tmp/one"
  printf '%s  %s\n' "$bin" "$tmp/one" | sha256sum -c -
  chmod 0755 "$tmp/one"
  mv "$tmp/one" core/zerotier-one
fi
docker compose --profile tools config --quiet
echo 'Runtime ready. Only initialize a NEW installation. Never run init on an existing Planet.'
