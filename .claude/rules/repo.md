## Deploy

`npx wrangler deploy` from the repo root is the production deploy: it builds the site with the Hugo pinned in `site/build.sh` and publishes `site/public/` to the `gargantis` Worker at https://gargantis.com/. Run it only when the user asks. A push of `main` does not deploy: the repo is not connected to Workers Builds.

## Gate

Run before every commit.

## Conflict stops

Every file: whenever the two sides assert different things, show both versions and ask.

## Branch names

`fix-login-timeout`, `add-export-button`, `update-readme`
