import type { Env } from "../env";
import { fetchJson } from "../router";

export interface DispatchResult {
  ok: boolean;
  workflow: string;
  ref: string;
  dispatched_at: string;
  hint: string;
}

export interface RunSummary {
  id: number;
  status: string;
  conclusion: string | null;
  html_url: string;
  created_at: string;
  updated_at: string;
  head_sha: string;
  display_title: string;
}

function ghHeaders(env: Env) {
  if (!env.GITHUB_TOKEN) throw new Error("GITHUB_TOKEN secret not configured on the Worker.");
  return {
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "free-video-maker-mcp/0.1",
  };
}

export async function dispatchRender(env: Env, manifest: unknown, ref?: string): Promise<DispatchResult> {
  if (!env.GITHUB_OWNER) throw new Error("GITHUB_OWNER var not set.");
  const workflow = env.GITHUB_WORKFLOW_FILE || "render.yml";
  const actualRef = ref ?? env.GITHUB_DEFAULT_REF ?? "main";

  const r = await fetch(
    `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/actions/workflows/${workflow}/dispatches`,
    {
      method: "POST",
      headers: { ...ghHeaders(env), "Content-Type": "application/json" },
      body: JSON.stringify({
        ref: actualRef,
        inputs: { manifest: JSON.stringify(manifest) },
      }),
    }
  );
  if (r.status !== 204) {
    const body = await r.text();
    throw new Error(`workflow_dispatch → ${r.status}: ${body}`);
  }
  return {
    ok: true,
    workflow,
    ref: actualRef,
    dispatched_at: new Date().toISOString(),
    hint: "Poll with render_status in ~10s. Workflow will appear on the Actions runs list once it starts.",
  };
}

export async function latestRuns(env: Env, limit: number = 5): Promise<RunSummary[]> {
  const data = await fetchJson<any>(
    `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/actions/workflows/${env.GITHUB_WORKFLOW_FILE}/runs?per_page=${limit}`,
    { headers: ghHeaders(env) }
  );
  return (data.workflow_runs ?? []).map((r: any): RunSummary => ({
    id: r.id,
    status: r.status,
    conclusion: r.conclusion,
    html_url: r.html_url,
    created_at: r.created_at,
    updated_at: r.updated_at,
    head_sha: r.head_sha,
    display_title: r.display_title ?? r.name,
  }));
}

export async function runStatus(env: Env, runId: number): Promise<RunSummary> {
  const r = await fetchJson<any>(
    `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/actions/runs/${runId}`,
    { headers: ghHeaders(env) }
  );
  return {
    id: r.id,
    status: r.status,
    conclusion: r.conclusion,
    html_url: r.html_url,
    created_at: r.created_at,
    updated_at: r.updated_at,
    head_sha: r.head_sha,
    display_title: r.display_title ?? r.name,
  };
}

export interface ReleaseAssetInfo {
  tag: string;
  name: string;
  url: string;
  size: number;
  updated_at: string;
}

export async function findReleaseAsset(env: Env, slug: string): Promise<ReleaseAssetInfo | null> {
  const releases = await fetchJson<any[]>(
    `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/releases?per_page=25`,
    { headers: ghHeaders(env) }
  );
  for (const rel of releases) {
    if (!rel.tag_name?.startsWith(`render-${slug}`)) continue;
    const asset = rel.assets?.find((a: any) => a.name?.endsWith(".mp4"));
    if (asset) {
      return {
        tag: rel.tag_name,
        name: asset.name,
        url: asset.browser_download_url,
        size: asset.size,
        updated_at: asset.updated_at,
      };
    }
  }
  return null;
}
