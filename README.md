# free-video-maker

A $0 Bengali documentary production pipeline, driven from Claude.ai Free on an Android phone.

- **Claude.ai Free** acts as the director (one custom MCP connector).
- A **Cloudflare Workers MCP router** fans the single connector out to every free-tier provider (Pexels, Pixabay, Unsplash, Wikimedia, LoC, NASA, Europeana, Pollinations.ai) and triggers rendering.
- **GitHub Actions** (public repo = unlimited free minutes) does the heavy FFmpeg render.
- The finished MP4 is published as a **GitHub Release asset** and the direct URL is returned to Claude.

See [`COMPATIBILITY_AUDIT.md`](./COMPATIBILITY_AUDIT.md) for the full research backing every provider choice.

## What's here

```
.
├── .github/workflows/render.yml     # the render farm
├── mcp-router/                      # Cloudflare Workers MCP server
│   ├── src/
│   │   ├── index.ts                 # HTTP entry
│   │   ├── mcp.ts                   # JSON-RPC 2.0 MCP transport
│   │   ├── tools.ts                 # tool definitions + handlers
│   │   ├── router.ts                # failover logic
│   │   ├── cache.ts                 # KV cache helper
│   │   └── providers/               # stock, image-gen, tts, github
│   ├── wrangler.toml
│   └── package.json
├── render/                          # Python render pipeline run inside Actions
│   ├── compose.py                   # orchestrator: manifest → MP4
│   ├── tts.py                       # edge-tts → gcp → azure → piper
│   ├── images.py                    # download, normalize, subject-segment
│   ├── video.py                     # FFmpeg Ken Burns, parallax, concat, mux
│   ├── subtitles.py                 # SRT builder
│   └── requirements.txt
├── schemas/manifest.schema.json
├── examples/sample-manifest.json    # 60-second Padma Bridge documentary
├── scripts/android-setup.sh         # Termux bootstrap
└── COMPATIBILITY_AUDIT.md
```

## End-to-end setup (one-time, ~30 minutes)

### 1. GitHub repo
1. Fork or create `free-video-maker` as a **public** repo (unlimited free Actions minutes).
2. Push this code to `main`.
3. In repo Settings → Actions → General, make sure Workflows have **Read and write** permissions (needed to upload the final MP4 as a release).

### 2. Cloudflare Workers MCP router
On any computer with Node 20+ (or a GitHub Codespace — free 60 core-hours/mo):

```sh
cd mcp-router
npm install
npx wrangler login
npx wrangler kv namespace create CACHE
# Copy the resulting id into wrangler.toml under [[kv_namespaces]].

# Secrets (paste value when prompted):
npx wrangler secret put GITHUB_TOKEN        # fine-grained PAT: Actions=write, Contents=write
npx wrangler secret put PEXELS_API_KEY
npx wrangler secret put PIXABAY_API_KEY
npx wrangler secret put UNSPLASH_ACCESS_KEY
npx wrangler secret put NASA_API_KEY        # optional (DEMO_KEY works but is 50/day)
npx wrangler secret put EUROPEANA_API_KEY   # optional
npx wrangler secret put HF_TOKEN            # optional

# Set GITHUB_OWNER in wrangler.toml [vars], then:
npx wrangler deploy
```

You now have `https://free-video-maker-mcp.<your-handle>.workers.dev/mcp`.

### 3. Connect Claude.ai Free
Claude → Settings → Connectors → **Add custom connector**. Paste the `/mcp` URL above.

Free plan allows exactly **one** custom connector; this is it.

### 4. Android (Termux) front-end
Install Termux from **F-Droid** (not Play Store). Then:

```sh
curl -sSL https://raw.githubusercontent.com/<your-handle>/free-video-maker/main/scripts/android-setup.sh | bash
```

This installs Python, FFmpeg, `gh`, `cloudflared`, and runs `gh auth login` so the phone can dispatch renders without the MCP (useful for local debugging).

## Producing a documentary from Claude

1. Ask Claude: *"Make a 90-second Bengali documentary about <topic>."*
2. Claude uses the connector's `search_photos` / `gen_image` / `plan_bengali_tts` / `manual_shot_hint` tools to assemble a manifest matching [`schemas/manifest.schema.json`](./schemas/manifest.schema.json).
3. Claude calls `dispatch_render`. The Worker POSTs to GitHub Actions' `workflow_dispatch` endpoint with the manifest inline.
4. GitHub Actions:
   - synthesizes narration (edge-tts Bengali neural voice),
   - downloads every image/video asset,
   - runs FFmpeg Ken Burns / parallax on stills,
   - burns Bengali subtitles with Noto Sans Bengali,
   - mixes narration + optional background music,
   - uploads the MP4 as a release asset named `render-<slug>-<run_id>`.
5. Claude polls `render_status` and then `get_final_video` to return a direct download URL.

### Failover chains (enforced in code)

```
IMAGE    Pollinations.ai  →  HF ZeroGPU FLUX-schnell (planned)
STOCK    Pexels  →  Pixabay  →  Unsplash  →  Wikimedia  →  NASA  →  LoC
VOICE    edge-tts  →  Google Cloud TTS  →  Azure F0  →  Piper offline
VIDEO    FFmpeg zoompan + rembg parallax on stills   (primary, unlimited)
         └─ accent shots only: manual_shot_hint on Vidu/Kling/Runway browser apps
```

See `src/router.ts` and `src/providers/*.ts` for the exact ordering.

## Honest limitations

- **edge-tts commercial use is a ToS grey area.** If you monetize on YouTube, swap `voice.provider` to `"gcp"` or `"azure"` in the manifest and configure `GCP_TTS_KEY` / `AZURE_SPEECH_KEY+REGION` as repository secrets.
- **Pollinations output has an unstated license.** For strictly commercial-safe generation, add an HF ZeroGPU Space running FLUX.1-schnell (Apache-2.0) and point `providers/image-gen.ts` at its Gradio API — placeholder is in the file.
- **Browser-only AI-video services** (Kling, Vidu Off-Peak, Runway free, Luma, Pika) cannot be honestly automated. `manual_shot_hint` returns the prompt + steps for the user to paste into the browser, then the resulting URL goes into `visual.ai_video_url` by hand.
- **No celebrity/named-historical-figure portraits** from any generator — prompt archetypes, not names.
- **Running the MCP server from inside Termux is not supported.** Android 12+ phantom-process killer and OEM battery skins terminate background workers. Host the router on Cloudflare Workers (always-on, 100k req/day free).
- **No bypassing of provider quotas, no multi-accounting, no fake quota values.** If every provider in a chain fails, the Worker returns the exact failure reasons for every attempt (see `router.ts` `attempts`), and the render aborts with a `production_log.md` the user can read.

## Local testing (optional, from a computer with FFmpeg)

```sh
python -m venv .venv && . .venv/bin/activate
pip install -r render/requirements.txt
python -m render.compose \
  --manifest examples/sample-manifest.json \
  --out tmp/padma \
  --log tmp/padma/production_log.md
# → tmp/padma/padma-setu-60s.mp4
```

(The sample manifest references placeholder URLs; replace them with real asset URLs returned by `search_photos` / `gen_image` before expecting a usable video.)

## License

Code: MIT. Each generated documentary carries the licenses of its component assets — the pipeline records them in `provider_registry.json` per render.
