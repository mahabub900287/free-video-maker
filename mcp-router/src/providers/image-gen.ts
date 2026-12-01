import type { Env } from "../env";
import { failover, type FailoverResult } from "../router";

export interface GeneratedImage {
  url: string;
  prompt: string;
  provider: string;
  license: string;
  disclaimer: string;
  width: number;
  height: number;
}

export async function generateImage(
  env: Env,
  prompt: string,
  width: number = 1920,
  height: number = 1080,
  seed?: number
): Promise<FailoverResult<GeneratedImage>> {
  return failover<GeneratedImage>([
    {
      name: "pollinations",
      available: true,
      run: async () => {
        const q = new URLSearchParams({
          width: String(width),
          height: String(height),
          nologo: "true",
          enhance: "true",
          ...(seed !== undefined ? { seed: String(seed) } : {}),
        });
        const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?${q}`;
        const head = await fetch(url, { method: "GET", headers: { Accept: "image/*" } });
        if (!head.ok) throw new Error(`pollinations ${head.status}`);
        return {
          url,
          prompt,
          provider: "pollinations",
          license: "unstated — treat as derivative, re-encode downstream",
          disclaimer: "AI-generated reconstruction",
          width,
          height,
        };
      },
    },
    {
      name: "hf-zerogpu-flux-schnell",
      available: !!env.HF_TOKEN,
      run: async () => {
        throw new Error("HF ZeroGPU requires a gradio_client session; implement by proxying to a duplicated Space. Skipping until a Space URL is configured.");
      },
    },
  ]);
}
