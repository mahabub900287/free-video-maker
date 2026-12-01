# MCP Router (Cloudflare Worker)

The one custom MCP connector Claude.ai Free is allowed to have. Fans out to every free provider.

## Tools exposed

| Tool | Purpose |
|---|---|
| `search_photos` | Pexels → Pixabay → Unsplash → Wikimedia → NASA → LoC |
| `search_videos` | Pexels → Pixabay |
| `search_audio`  | Freesound CC0 (Pixabay Music has no JSON API, falls through) |
| `gen_image`     | Pollinations.ai (keyless) → HF ZeroGPU placeholder |
| `plan_bengali_tts` | Pick a Bengali voice for the manifest; synthesis happens in Actions |
| `list_bengali_voices` | The four Microsoft neural Bengali voices |
| `dispatch_render` | POST to GitHub Actions `workflow_dispatch` |
| `list_runs`     | Recent workflow runs |
| `render_status` | Status + conclusion of one run |
| `get_final_video` | Finds the release asset URL for a slug |
| `manual_shot_hint` | For browser-only AI-video services — returns prompt + steps |

## Dev

```sh
npm install
cp .dev.vars.example .dev.vars   # paste your keys
npm run dev
# open http://localhost:8787/mcp with `curl -X POST ... '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`
```

## Deploy

```sh
npx wrangler login
npx wrangler kv namespace create CACHE
# copy id into wrangler.toml
npx wrangler secret put GITHUB_TOKEN
npx wrangler secret put PEXELS_API_KEY
npx wrangler secret put PIXABAY_API_KEY
npx wrangler secret put UNSPLASH_ACCESS_KEY
npx wrangler secret put NASA_API_KEY        # optional
npx wrangler secret put EUROPEANA_API_KEY   # optional
npx wrangler secret put HF_TOKEN            # optional
npx wrangler deploy
```

Set `GITHUB_OWNER` in `wrangler.toml` `[vars]` before `wrangler deploy`.

## Connect to Claude.ai

Claude → Settings → Connectors → Add custom connector → `https://free-video-maker-mcp.<your>.workers.dev/mcp`
