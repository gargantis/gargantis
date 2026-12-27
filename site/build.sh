#!/usr/bin/env bash
# Builds the site into site/public/ with the Hugo pinned below, so a deploy
# never depends on whichever Hugo this machine or Cloudflare's build image has.
# wrangler.jsonc runs it as the build command before every `wrangler deploy`
# (production) and `wrangler preview` (a branch's Preview).
# The floor is hugo-book's own [module.hugoVersion] (0.146.0, extended): too
# old a Hugo says so on the first line of the build log.
#
# To bump Hugo, change version and copy the linux-amd64 extended tarball's
# sha256 from that release's hugo_<version>_checksums.txt.
set -euo pipefail

version=0.168.0
sha256=787f100057328824f38c6ad7c87ff10d6451ae0a7bc39cedaad0dd2bcde17e53
tarball="hugo_extended_${version}_linux-amd64.tar.gz"

if command -v hugo >/dev/null && hugo version | grep -q "v${version}.*extended"; then
  hugo=hugo
else
  echo "Fetching Hugo ${version} extended (found: $(hugo version 2>/dev/null || echo none))"
  dir="$(mktemp -d)"
  trap 'rm -rf "$dir"' EXIT
  curl -sSfL -o "$dir/$tarball" "https://github.com/gohugoio/hugo/releases/download/v${version}/${tarball}"
  echo "${sha256}  ${dir}/${tarball}" | sha256sum --check --quiet
  tar -xzf "$dir/$tarball" -C "$dir" hugo
  hugo="$dir/hugo"
fi

"$hugo" version
"$hugo" --source "$(dirname "$0")" --minify --cleanDestinationDir

# Keep Previews out of search engines: Cloudflare does that for their workers.dev
# addresses but not for those on gargantis.com. Its builds name the branch in
# WORKERS_CI_BRANCH; a build anywhere else is production's.
if [ "${WORKERS_CI_BRANCH:-main}" != main ]; then
  printf '/*\n  X-Robots-Tag: noindex\n' >> "$(dirname "$0")/public/_headers"
fi
