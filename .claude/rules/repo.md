## Deploy

Cloudflare Workers Builds builds every push with `site/build.sh`, which pins Hugo, and deploys it to the `gargantis` Worker:

- A push of `main` deploys production, https://gargantis.com/.
- A push of any other branch deploys that branch's Preview at `https://<branch>.gargantis.com`. Anyone with the address can open it, so pushing a branch publishes it. A branch made before `wrangler.jsonc` had its `previews` block needs `main` merged in first, or its build fails.

The settings are in `wrangler.jsonc`, except the connection to GitHub. That one is in the Cloudflare dashboard, under the Worker's Settings > Builds: production branch `main`, preview builds on, and no build command, because wrangler runs `site/build.sh` itself.

`npx wrangler deploy` by hand sends whatever is checked out to production. Run it only when the user asks.

## Gate

Run before every commit.

## Conflict stops

Every file: whenever the two sides assert different things, show both versions and ask.

## Branch names

`fix-login-timeout`, `add-export-button`, `update-readme`
