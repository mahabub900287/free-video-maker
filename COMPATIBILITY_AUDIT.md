# $0 AI DOCUMENTARY FACTORY — COMPATIBILITY AUDIT

**Date:** 2026-12-01
**Scope:** Verified free providers for a Bengali documentary pipeline operated from an Android phone with Claude.ai Free as the controller.
**Verification bar:** Pricing / docs pages read on 2026-12-01. "Unverified" flags items confirmed only via secondary sources.

---

## 0. HEADLINE FINDINGS — READ FIRST

1. **Claude.ai Free CAN use ONE custom remote MCP connector.** Anthropic's own help article confirms Free, Pro, Max, Ultra, Team, Enterprise are eligible; Free is capped at exactly one custom connector. The MCP server must be reachable over public HTTPS. [Anthropic support](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)
   **→ Design implication: one unified "router" MCP that fans out to every provider internally.** Not multiple connectors.

2. **"Free AI video with a working API" barely exists in late 2026.** Runway/Luma/Pika/Kling/Hailuo free tiers are **browser-app-only** with watermarks and non-commercial licenses. The honest $0 primary strategy is **FFmpeg `zoompan` Ken Burns + rembg parallax on still images**, with AI video as burst accent only.

3. **Running a long-lived MCP server inside Termux on Android is not realistic.** Android 12+ phantom-process killer and OEM battery skins terminate background workers even with `termux-wake-lock`. Host the MCP off-phone (Cloudflare Workers recommended).

4. **GitHub Actions on public repos is unlimited free standard-runner minutes** — this is where the actual video rendering happens, not on the phone.

5. **Nothing here is a hard blocker.** The pipeline is buildable. Realistic manual steps: one API-key signup per external provider, one GitHub repo, one Cloudflare Workers account. All free.

---

## 1. RESEARCH / STOCK MEDIA LAYER

### 1a. Stock photo / video (commercial-safe for YouTube)

| Provider | Free quota | Auth | YouTube monetization | Gotcha |
|---|---|---|---|---|
| **Pexels** [docs](https://www.pexels.com/api/documentation/) | 200 req/hr, 20k/mo | API key (header) | Yes | Rate-limit upgrades "currently paused" |
| **Pixabay** [docs](https://pixabay.com/api/docs/) | ~100 req / 60s | API key (query) | Yes | 24-hr caching required by terms |
| **Unsplash** [docs](https://unsplash.com/documentation) | Demo 50/hr; 5k/hr after review | OAuth / access key | Yes (attribution requested, not legally required) | Terms forbid building competing service |

### 1b. Archival / historical imagery

| Source | Free quota | Auth | Terms gotcha |
|---|---|---|---|
| **Wikimedia Commons** | ~hundreds/hr anonymous, several thousand/hr auth'd | Optional OAuth | Per-file license (filter with `imageinfo&iiprop=extmetadata`); new rate caps rolled out March–May 2026 |
| **Internet Archive** | Fair-use throttle, 10k search-pagination cap | None for reads | **Many items marked non-commercial-only**; monetized YouTube counts as commercial per archive.org rights page |
| **NASA Image/Video** | 1000/hr registered, 50/day DEMO_KEY | API key | Mostly public domain; astronaut likeness needs release |
| **Library of Congress** | 20 req/min (JSON), 150 req/min (media) | None | Exceed → 1-hr block + CAPTCHA |
| **Europeana** | Personal key "generous" (~120/10s) | Free key | Personal-key limits reduced through April 2026; upgrade to Project key for production |
| **Openverse** | "Sufficient for most" anonymous | Optional bearer | Check `/rate_limit`; all CC-licensed |

### 1c. Audio (music + SFX)

| Source | Free | Commercial on free | Gotcha |
|---|---|---|---|
| **Pixabay Music** | Free site | YouTube-safe | **No API endpoint** — must scrape HTML |
| **Freesound** | 60/min, 2k/day, 500 OAuth downloads/day | **NO — commercial needs separate license from UPF** | Filter to CC0-only yourself for YouTube safety |
| **Jamendo API** | Free tier | Per-track CC license | Replacement for dead FMA |
| **YouTube Audio Library** | No public API | Yes | Manual download via YouTube Studio; `yt-dlp` on it is ToS-grey |
| **Uppbeat** | API "register interest" (not released) | Free plan requires credit line | Not programmatically usable in 2026 |

---

## 2. IMAGE GENERATION LAYER

| Provider | Free | API | MCP | YouTube-safe | Gotcha |
|---|---|---|---|---|---|
| **Pollinations.ai Classic** [docs](https://github.com/pollinations/pollinations/blob/master/APIDOCS.md) | Keyless, 1 img/IP/~45s | HTTPS GET | Community | **Output license unstated** — upscale/re-encode before use | 768×768 default, visible logo on free (`nologo` needs account), 45s cooldown |
| **HF ZeroGPU Spaces** [docs](https://huggingface.co/docs/hub/spaces-zerogpu) | ~5 GPU-min/day free | `gradio_client` | — | **FLUX.1-schnell is Apache-2.0 → YouTube-safe**; FLUX.1-dev non-commercial | Failed runs still burn quota; queue can be long |
| **Stability AI** [pricing](https://docs.stability.ai/pricing) | **25 credits one-time** (~3 Ultra, ~27 SDXL) | REST | — | Paid tier yes | One-time grant only |
| **Prodia** (unverified) | ~$20 signup credit, no CC | REST | — | Yes | v2 FLUX endpoints need Pro per docs |
| **fal.ai** | ~$10-20 one-time starter | REST | **Official mcp.fal.ai/mcp** | Yes | Burn-once credit; 2 concurrent req cap |
| **Replicate** | "Try for Free" collection (counts undisclosed) | REST | Official MCP | Yes | No explicit $ grant; metered |
| **Hugging Face Inference** [pricing](https://huggingface.co/docs/inference-providers/pricing) | **$0 credits on Free in 2026** — the old "free HF image API" ended | — | — | — | Paid-only; PRO is $9/mo |
| **Together.ai** | **None** (ended June 2026) | — | — | — | Historical "free tier" guides are stale |
| **Craiyon / Clipdrop / Leonardo API** | No real free API in 2026 | — | — | — | Skip |

**Verdict:** Primary **Pollinations.ai** (unlimited but slow + logo) → Fallback 1 **HF ZeroGPU with FLUX.1-schnell** (5 min/day, clean commercial license) → one-shot signup credits (Stability, Prodia, fal) as burst.

**Portrait caveat:** FLUX, SD3.5, and Civitai-hosted models all restrict celebrity/named-historical-figure likenesses. For documentary portraits, prompt archetypes ("1940s British war correspondent"), not names.

---

## 3. VIDEO GENERATION LAYER

**Reality:** Hosted AI video has no sustainable free API in late 2026. Free tiers are browser-app with watermarks and non-commercial licenses.

| Provider | Free | API? | MCP | Commercial on free | Max |
|---|---|---|---|---|---|
| **Kling AI** | 66 credits/day web app | Paid API only | Official | **No** | 10s / 1080p / 24-30fps |
| **Runway ML** | 125 credits ONE-TIME (never resets) | Paid API only | Community | No | 10s / 1080p |
| **Luma Dream Machine** | "Try for free" button (shrinking) | Paid-only | Via fal MCP | No | ~10s / 1080p-4K |
| **Pika Labs** | Credit-pack-only (Sept 2026 update) | Paid-only | Community | No | 5-10s / 1080p |
| **Hailuo / MiniMax** | ~200 one-time credits + daily refill | Paid API | Via fal/Replicate | No | 6-10s / 768p-2K |
| **Vidu** | Web ~80 credits/mo + **Off-Peak Mode = unlimited (slow)** | Signup $1 credit | — | Disputed | 4-8s / 1080p |
| **fal.ai** | ~$10-20 signup | Yes | **Official** | Yes (paid output) | Hosts Kling/Luma/Veo/Wan/Pika |
| **Google Veo** | No permanent free API | Paid | Via Vertex | Yes (paid) | 8s / 1080p / 24fps |
| **Wan 2.2 (self-host)** | **Apache 2.0 weights** | — | — | **Yes, YouTube-safe** | Needs RTX 4090-class GPU |
| **HF Inference (video)** | Deprecated late 2025 | — | — | — | Skip |

### The real $0 primary strategy: FFmpeg `zoompan` + parallax on stills

- **FFmpeg `zoompan` filter** — Ken Burns push-ins, pull-outs, pans. Over-scale source 2× before `zoompan` to avoid judder at 1080p30.
- **MoviePy** (`pip install moviepy`) — programmatic clip assembly, crossfades, captions, audio bed.
- **rembg** — subject segmentation → composite over drifted background plate = cheap parallax (no GPU).
- **3d-ken-burns** — depth-aware camera moves, research-grade, needs GPU.

**Verdict:** Primary **FFmpeg zoompan + rembg parallax on generated stills** → Fallback 1 **Vidu Off-Peak Mode** (unlimited slow, confirm commercial terms on your account) → Fallback 2 **Kling 66-credit daily web app** (manual, non-commercial, use for drafts) → Fallback 3 **fal.ai signup burst** for prototyping a real API path → Self-host **Wan 2.2** if a GPU appears later.

---

## 4. VOICE (BENGALI TTS) LAYER

| Provider | Bengali | Free | API | MCP | YouTube-safe |
|---|---|---|---|---|---|
| **Microsoft `edge-tts`** [GitHub](https://github.com/rany2/edge-tts) | 4 neural voices: `bn-BD-NabanitaNeural`, `bn-BD-PradeepNeural`, `bn-IN-BashkarNeural`, `bn-IN-TanishaaNeural` | Effectively unlimited, no SLA | Anonymous WebSocket | Trivial wrapper | **Grey area** — no explicit Microsoft license for non-Azure commercial use |
| **Google Cloud TTS** [pricing](https://cloud.google.com/text-to-speech/pricing) | `bn-IN` Standard + WaveNet | 4M/mo Standard, 1M/mo WaveNet | REST+gRPC | `tts-mcp` | Yes | **CC required** at signup; no `bn-BD` locale |
| **Azure Speech F0** | Same 4 voices as edge-tts (officially) | 500k chars/mo neural | REST + SDK | Via tts-mcp | Yes | CC required; ~10 hrs/mo |
| **Piper TTS** [voices](https://huggingface.co/rhasspy/piper-voices) | `bn_BD-google-medium` | **Unlimited, offline** | CLI/Python | Community | Yes (CC-BY with attribution) | Only one voice; medium quality |
| **gTTS** | `lang="bn"` | Undocumented 100-char/req; quality low | HTTPS | Community | Grey (unlicensed scraper) | Worse quality than edge-tts |
| **HF Inference (AI4Bharat Parler/VITS)** | Yes, 6+ Indic voices | $0.10/mo credits + 1000 req/day | REST | — | Model-license dependent | Cold starts 30-60s, 503s common |
| **ElevenLabs Bengali** | Yes | 10k chars/mo (~10 min) | REST | **Official MCP** | Attribution required on free | One short documentary exhausts it |

**Verdict:** Primary **edge-tts** (best Bengali neural, zero friction) → Fallback 1 **Google Cloud TTS bn-IN WaveNet** (1M chars/mo, clean license) → Fallback 2 **Azure F0** (same voices as edge-tts, officially licensed) → **Offline fallback: Piper bn_BD** (unlimited, works on Termux ARM64 and GitHub Actions).

**If you ever want fully license-clean narration from day one, skip edge-tts and go Google/Azure directly.**

---

## 5. HOSTING THE MCP ROUTER

You get exactly one Claude Free custom connector. Build one unified router MCP, host it on a persistent free-tier platform.

| Platform | Free | Always-on | HTTPS | MCP fit |
|---|---|---|---|---|
| **Cloudflare Workers** | 100k req/day, 10ms CPU/req | **Yes** | `*.workers.dev` | **Best.** Official template `npm create cloudflare@latest -- --template=cloudflare/ai/demos/remote-mcp-authless`; built-in `McpAgent` + `workers-oauth-provider`. [Launch post](https://blog.cloudflare.com/remote-model-context-protocol-servers-mcp/) |
| **Val.town** | ~100k runs/day (community) | Yes | `*.val.run` | Native MCP examples; no per-request CPU cap → best for large archive.org fetches |
| **Deno Deploy** | 1M req/mo, 20 GiB egress, 10 hr CPU | Yes (edge) | Yes | Excellent TS MCP target; native Streamable HTTP |
| **Vercel Hobby** | Generous, 60s max duration | Serverless (cold starts) | Yes | Official `/api/mcp` template |
| **Render free** | 750 inst-hrs/mo | **Sleeps after 15 min idle** (cold-start 30-60s) | Yes | Cold-starts will time out MCP handshakes |
| **Fly.io free** | New accounts: 2hr/7-day trial only | No | — | Not viable in 2026 |
| **Railway** | 30-day trial + $5 grant | No | — | Not viable |
| **Oracle Cloud Always-Free** | 1 ARM Ampere VM (halved Aug 2026) | Yes | DIY (Caddy/LE) | Most capable, most ops work |
| **Glitch** | **Shut down July 8, 2025** | — | — | Dead |

**Verdict:** **Cloudflare Workers** as primary MCP host → **Val.town** as fallback when the 10ms-CPU cap bites (large proxying) → **Deno Deploy** as second fallback. Use **Cloudflare Workers KV** (100k reads/day free) as a 24-hr cache to satisfy Pexels/Pixabay caching requirements for free.

---

## 6. RENDER FARM — GitHub Actions

- **Public repo: unlimited free standard-runner minutes.** Private: ~2000 min/mo.
- `ubuntu-latest` (public): **4 vCPU / 16 GB RAM / 14 GB SSD**. Job timeout 6 hours.
- FFmpeg + Python + Node preinstalled.
- **Release assets: up to 2 GiB per file, 1000 assets per release, no total-size cap, no bandwidth cap.** ← Land finished MP4s here.
- **Workflow artifacts:** 90-day retention default; counts toward billable Actions storage. Intermediate only.
- Trigger: `POST /repos/{owner}/{repo}/actions/workflows/{id}/dispatches` with fine-grained PAT. `gh workflow run render.yml -f manifest=@manifest.json` from Termux.
- Secrets: repository secrets injected as env vars. API keys live here.

Ref: [GitHub-hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners), [REST Actions Workflows](https://docs.github.com/en/rest/actions/workflows), [About releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases).

---

## 7. ANDROID (TERMUX) — WHAT YOU CAN & CAN'T RUN

**Install:** **F-Droid** or GitHub releases. **Never** mix with Play Store builds (sharedUserId conflict). `termux/termux-app` is maintained; Play Store version is deprecated/experimental.

**Works:**
- `pkg install python nodejs ffmpeg git gh openssh` — Python 3.12, Node 24, FFmpeg 6/7 with libx264/x265/vpx/opus.
- `termux-setup-storage` for `~/storage/shared`.
- `pkg install cloudflared` → `cloudflared tunnel --url http://localhost:PORT` for a free HTTPS tunnel.
- `gh` CLI, `curl`, `jq` — enough to drive the whole pipeline.
- Piper TTS, edge-tts, moviepy, ffmpeg on-device for small tasks.

**Blockers:**
- **No systemd.** Long-running processes die on OEM skins even with wake-lock.
- **Android 12+ phantom-process killer** — Signal 9 on long jobs (termux-app issue #5150).
- **No Docker, no CUDA, no Selenium bot-protected scraping.**
- **Local GPU inference not viable** — Mali/Adreno has no usable CUDA path; thermal throttle in minutes.
- **32-bit devices not supported** by most new packages.
- **Inbound network blocked** by carrier NAT — cannot be reached directly from the public internet.

**Rule of thumb:** phone drives the pipeline; GitHub Actions does the heavy render; Cloudflare Workers hosts the MCP router.

---

## 8. END-TO-END ARCHITECTURE

```
┌─────────────────┐
│  Claude.ai Free │  (phone browser)
└────────┬────────┘
         │ (1) one custom MCP connector
         ▼
┌────────────────────────────────┐
│  media-router MCP              │
│  on Cloudflare Workers         │
│  + Workers KV cache 24h        │
│                                │
│  Tools exposed:                │
│   search_photos  (Pexels→Pixabay→Unsplash→Wikimedia→LoC→NASA→Europeana)
│   search_video   (Pexels→Pixabay→Archive.org)
│   search_audio   (Pixabay→Freesound CC0→Jamendo)
│   gen_image      (Pollinations→HF ZeroGPU→signup-credit providers)
│   gen_video_hint (returns FFmpeg Ken Burns manifest + optional AI clip URL)
│   tts_bengali    (edge-tts→GCP→Azure→Piper)
│   dispatch_render(manifest) → POST /actions/workflows/dispatches
│   render_status(run_id)     → GET /actions/runs
│   fetch_release_asset(id)   → signed URL for the MP4
└────────┬───────────────────────┘
         │ (2) HTTP calls
         ▼
┌────────────────────────────────┐
│  External free-tier providers  │
│  + GitHub Actions render farm  │
└────────────────────────────────┘
         │
         │ (3) workflow uploads MP4 as release asset
         ▼
┌─────────────────┐
│  Phone gets URL │ → direct HTTPS download
└─────────────────┘
```

**Optional glue: Telegram bot** on Cloudflare Workers accepts `/render <topic>`, calls the MCP's `dispatch_render`, listens for GitHub `workflow_run` webhook, posts the final URL. Phone need not be online during the render.

---

## 9. FAILOVER CHAINS (concrete)

```
IMAGE   : Pollinations.ai  →  HF ZeroGPU (FLUX schnell)  →  Stability 25-cred  →  Prodia credits  →  fal.ai credits  →  FAIL
VIDEO   : FFmpeg zoompan+rembg (always first, $0, unlimited)
          └─ for accent clips only:
             Vidu Off-Peak  →  Kling daily 66  →  fal.ai signup credit  →  self-host Wan 2.2 (if GPU)  →  stills-only
VOICE   : edge-tts  →  GCP TTS (bn-IN WaveNet)  →  Azure F0  →  Piper bn_BD offline  →  phone recording fallback
STOCK   : Pexels  →  Pixabay  →  Unsplash  →  Wikimedia  →  LoC  →  NASA  →  Europeana  →  Internet Archive (non-commercial ones excluded)
MUSIC   : Pixabay Music (scrape)  →  Freesound CC0-only  →  Jamendo  →  silence
```

Router rules: retry with exponential backoff on 5xx/429, record provider + failure reason, do **not** rotate accounts within a single provider (TOS violation).

---

## 10. HARD LIMITATIONS & HONEST BLOCKERS

1. **"Automatic failover" works only where the provider has a real API or MCP.** For Kling/Luma/Pika/Vidu web apps: there is no honest way to automate — those remain manual browser steps. The router should expose a `prepare_manual_shot(prompt, provider_hint)` tool that returns prompt + copy-to-clipboard text the user pastes into the browser. **Do not claim auto-failover for browser-only services.**

2. **edge-tts commercial use is a grey area.** For monetized YouTube, the honest path is Google Cloud TTS or Azure. If you accept risk, keep edge-tts but have Piper as the offline fallback.

3. **Pollinations output license is unstated.** For commercial YouTube, prefer HF ZeroGPU + **FLUX.1-schnell** (Apache-2.0) as the real "commercial-safe free" image path.

4. **Internet Archive non-commercial items are off-limits for monetized videos** — the archive.org rights page is explicit.

5. **Freesound free tier is personal-use only** — commercial needs a separate UPF license. Filter to CC0 for your pipeline.

6. **One MCP connector cap on Claude Free.** You cannot plug in both Fal's official MCP and Replicate's and Cloudflare's. Your single router has to carry them all.

7. **Rate limits still bind at Claude.ai Free.** The MCP connector does not unlock extra messages. Batch research turns.

8. **Celebrity / named-historical-figure faces are restricted across FLUX/SD3.5/Civitai hosted models.** Documentary portraits must be archetypes, not named individuals.

9. **Any claim of a free credit amount from a third party was NOT confirmed on the provider's own pricing page** (fal.ai ~$10-20, Replicate "Try for Free") — re-verify at signup.

10. **Promos change fast.** Fish Audio free API promo closed Nov 30, 2026. Kling daily credit numbers conflict (66 vs 166) across accounts. Validate at signup, not from this document.

---

## 11. FIRST BUILD CHECKLIST (what to set up, in order)

1. **GitHub:** create a public repo `free-video-maker`. Enable Actions.
2. **Cloudflare:** free account. `npm create cloudflare@latest -- --template=cloudflare/ai/demos/remote-mcp-authless` as the MCP skeleton.
3. **API keys** (sign up, store in `wrangler secret put`): Pexels, Pixabay, Unsplash, NASA, Europeana, Hugging Face token, Google Cloud TTS service-account JSON (optional), ElevenLabs (optional).
4. **Termux (F-Droid):** `pkg install python nodejs ffmpeg git gh openssh jq curl cloudflared`.
5. **GitHub fine-grained PAT:** scoped to `free-video-maker` repo, `Actions: write` + `Contents: write` (for release uploads). Store **in the MCP's secrets**, not on the phone.
6. **Add the MCP URL** as a Claude.ai custom connector (Settings → Connectors → Add custom connector → paste `https://<your-worker>.workers.dev/mcp`).
7. **Workflow file** `.github/workflows/render.yml` — triggered by `workflow_dispatch` with a `manifest` input; installs edge-tts + moviepy + rembg; downloads assets by URL; runs FFmpeg; uploads MP4 to a release.
8. **Smoke test:** ask Claude to generate a 30-second Bengali clip about anything. Observe each failover path end-to-end before scaling.

---

## 12. PRODUCTION FOLDER TEMPLATE (per §9 of the master prompt)

```
projects/<slug>/
├── research.md
├── script.md
├── storyboard.csv
├── image_prompts.md
├── video_prompts.md
├── narration.txt
├── subtitles.srt
├── editing_timeline.md
├── provider_registry.json      # which provider served each asset + timestamp
├── production_log.md           # ordered log of failed/retried steps
└── final_video.mp4             # fetched from GitHub release
```

The MCP's `dispatch_render` tool should refuse a manifest that would require a provider currently over quota and either (a) swap to the next in the chain or (b) return the exact blocker string per the master prompt's "report the exact blocker" rule.

---

## 13. OPEN QUESTIONS TO CONFIRM AT SIGNUP

- fal.ai starter credit amount (page doesn't disclose)
- Replicate "Try for Free" per-model limits (no explicit $ grant on pricing page)
- Vidu Off-Peak Mode commercial clause on free plan (sources conflict)
- Current Kling daily credit value on *your* account (reports range 66–166)
- Prodia v2 FLUX endpoint access on free credits (docs imply Pro-only)
- Oracle Cloud Always-Free Ampere availability in your region (capacity is hit-or-miss)

Record these in `provider_registry.json` once verified.

---

## 14. WHAT THIS AUDIT DOES NOT COVER

- The actual Workers MCP code (next deliverable).
- The actual GitHub Actions workflow YAML (next deliverable).
- Prompt templates for script/scene/image generation (to be derived from the existing Skill in `YouTube_Documentary_Production_Studio_Claude_Skill/`).
- A sample 1-minute documentary end-to-end (explicitly deferred per the master prompt's "Do not start generating the documentary yet").

---

*Verification date: 2026-12-01. Treat every quota in this document as "correct on that date, re-check at signup."*
