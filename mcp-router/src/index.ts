import type { Env } from "./env";
import { handleMcp } from "./mcp";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/") {
      return json({
        name: "free-video-maker-mcp",
        version: "0.1.0",
        mcp_endpoint: `${url.origin}/mcp`,
        docs: "Use this URL as a Claude.ai custom connector (Settings → Connectors → Add custom connector).",
      });
    }

    if (url.pathname === "/mcp") {
      if (request.method === "GET") {
        return new Response(null, { status: 405, headers: { Allow: "POST, OPTIONS" } });
      }
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: cors() });
      }
      if (request.method !== "POST") {
        return new Response("method not allowed", { status: 405 });
      }
      let body: unknown;
      try { body = await request.json(); } catch { return new Response("invalid json", { status: 400 }); }
      const resp = await handleMcp(env, body);
      if (resp === null) return new Response(null, { status: 202, headers: cors() });
      return json(resp);
    }

    if (url.pathname === "/health") {
      return json({ ok: true, ts: new Date().toISOString() });
    }

    return new Response("not found", { status: 404 });
  },
};

function json(data: unknown, status: number = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...cors() },
  });
}

function cors(): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, Mcp-Session-Id",
    "Access-Control-Max-Age": "86400",
  };
}
