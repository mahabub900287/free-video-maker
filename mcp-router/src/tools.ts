import { z } from "zod";
import type { Env } from "./env";
import { searchPhotos, searchVideos, searchAudio } from "./providers/stock";
import { generateImage } from "./providers/image-gen";
import { planBengaliTts, listBengaliVoices } from "./providers/tts";
import { dispatchRender, latestRuns, runStatus, findReleaseAsset } from "./providers/github";

export interface ToolResult {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
}

function text(obj: unknown): ToolResult {
  return { content: [{ type: "text", text: typeof obj === "string" ? obj : JSON.stringify(obj, null, 2) }] };
}

function errorText(msg: string): ToolResult {
  return { isError: true, content: [{ type: "text", text: msg }] };
}

export const TOOL_DEFS = [
  {
    name: "search_photos",
    description: "Search free, commercial-safe stock/archival photos. Failover: Pexels → Pixabay → Unsplash → Wikimedia → NASA → Library of Congress. Returns top matches with license metadata.",
    inputSchema: z.object({ query: z.string().min(1), max: z.number().int().min(1).max(10).default(5) }),
  },
  {
    name: "search_videos",
    description: "Search free stock video clips. Failover: Pexels → Pixabay.",
    inputSchema: z.object({ query: z.string().min(1), max: z.number().int().min(1).max(10).default(5) }),
  },
  {
    name: "search_audio",
    description: "Search CC0-filtered music/SFX. Note: Pixabay Music has no JSON API; this falls back to Freesound CC0 only.",
    inputSchema: z.object({ query: z.string().min(1), max: z.number().int().min(1).max(10).default(5) }),
  },
  {
    name: "gen_image",
    description: "Generate a documentary visual via free image-gen providers. Pollinations.ai primary (keyless, slow, watermark-free with nologo). Returns url + license disclaimer.",
    inputSchema: z.object({
      prompt: z.string().min(3),
      width: z.number().int().min(256).max(2048).default(1920),
      height: z.number().int().min(256).max(2048).default(1080),
      seed: z.number().int().optional(),
    }),
  },
  {
    name: "plan_bengali_tts",
    description: "Pick the best Bengali TTS voice/provider for the given constraints. Does NOT synthesize audio (that happens inside GitHub Actions); returns the voice_id to embed in the manifest.",
    inputSchema: z.object({
      sample_text: z.string().default(""),
      provider: z.enum(["edge-tts", "gcp", "azure", "piper"]).default("edge-tts"),
      voice_id: z.string().optional(),
      gender: z.enum(["male", "female"]).optional(),
    }),
  },
  {
    name: "list_bengali_voices",
    description: "List the four Microsoft neural Bengali voices available via edge-tts and Azure.",
    inputSchema: z.object({}),
  },
  {
    name: "dispatch_render",
    description: "Trigger the GitHub Actions render workflow with the given manifest. Returns immediately; use render_status / list_runs to track.",
    inputSchema: z.object({
      manifest: z.unknown().describe("A full documentary manifest matching schemas/manifest.schema.json."),
      ref: z.string().optional(),
    }),
  },
  {
    name: "list_runs",
    description: "List recent GitHub Actions render workflow runs.",
    inputSchema: z.object({ limit: z.number().int().min(1).max(20).default(5) }),
  },
  {
    name: "render_status",
    description: "Get status + conclusion of one GitHub Actions run.",
    inputSchema: z.object({ run_id: z.number().int() }),
  },
  {
    name: "get_final_video",
    description: "Find the finished MP4 for a project slug on the repo's GitHub Releases. Returns a direct download URL.",
    inputSchema: z.object({ slug: z.string().min(1) }),
  },
  {
    name: "manual_shot_hint",
    description: "For browser-only AI-video services (Kling, Vidu, Runway free). Returns the prompt text and steps the user should perform in their browser, then the asset URL to drop into the manifest. Honest — this is NOT auto-generation; it is a prepared manual step.",
    inputSchema: z.object({
      prompt: z.string().min(3),
      service: z.enum(["kling", "vidu-offpeak", "runway", "luma", "pika"]).default("vidu-offpeak"),
      duration_s: z.number().int().min(2).max(10).default(5),
    }),
  },
];

export async function callTool(env: Env, name: string, raw: unknown): Promise<ToolResult> {
  const def = TOOL_DEFS.find((t) => t.name === name);
  if (!def) return errorText(`unknown tool: ${name}`);
  const parsed = def.inputSchema.safeParse(raw ?? {});
  if (!parsed.success) return errorText(`invalid args for ${name}: ${parsed.error.message}`);
  const args: any = parsed.data;

  try {
    switch (name) {
      case "search_photos": return text(await searchPhotos(env, args.query, args.max));
      case "search_videos": return text(await searchVideos(env, args.query, args.max));
      case "search_audio":  return text(await searchAudio(env, args.query, args.max));
      case "gen_image":     return text(await generateImage(env, args.prompt, args.width, args.height, args.seed));
      case "plan_bengali_tts": return text(planBengaliTts(args.sample_text, args));
      case "list_bengali_voices": return text(listBengaliVoices());
      case "dispatch_render": return text(await dispatchRender(env, args.manifest, args.ref));
      case "list_runs":       return text(await latestRuns(env, args.limit));
      case "render_status":   return text(await runStatus(env, args.run_id));
      case "get_final_video": {
        const a = await findReleaseAsset(env, args.slug);
        return text(a ?? { found: false, hint: `No release yet for slug=${args.slug}. If render_status says completed/success, wait ~30s for the upload step to finish.` });
      }
      case "manual_shot_hint": return text({
        service: args.service,
        prompt: args.prompt,
        duration_s: args.duration_s,
        steps: manualSteps(args.service, args.prompt, args.duration_s),
        then: "Download the clip, upload it as a release asset or host it anywhere public, and paste the URL into the scene's visual.ai_video_url.",
        honest_disclosure: "This is a prepared manual step. No automated failover exists for browser-only services; claiming otherwise would be dishonest per the master prompt's rules.",
      });
    }
    return errorText(`tool ${name} has no handler`);
  } catch (e) {
    return errorText(e instanceof Error ? e.message : String(e));
  }
}

function manualSteps(service: string, prompt: string, duration_s: number): string[] {
  const common = [
    `Open the service's web app and sign in.`,
    `Paste the prompt below into the Text→Video or Image→Video field.`,
    `--- PROMPT ---\n${prompt}\n---`,
    `Set duration to ~${duration_s}s, 1080p if available.`,
    `Generate. Watermarks on free output are expected; crop/overlay in post if needed.`,
    `Download the final MP4.`,
  ];
  const site: Record<string, string> = {
    "kling": "https://app.klingai.com — 66 credits/day free, non-commercial.",
    "vidu-offpeak": "https://www.vidu.com — Off-Peak Mode is the free generation path. Slow queue.",
    "runway": "https://app.runwayml.com — 125 one-time credits, Gen-4.5 costs ~12/s.",
    "luma": "https://lumalabs.ai/dream-machine — Try-for-free button, shrinking availability.",
    "pika": "https://pika.art — free plan is credit-pack-only in late 2026.",
  };
  return [site[service] ?? service, ...common];
}
