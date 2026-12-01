import { z } from "zod";
import type { Env } from "./env";
import { TOOL_DEFS, callTool } from "./tools";

interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: any;
}

interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

function ok(id: JsonRpcRequest["id"], result: unknown): JsonRpcResponse {
  return { jsonrpc: "2.0", id: id ?? null, result };
}

function err(id: JsonRpcRequest["id"], code: number, message: string): JsonRpcResponse {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

function toJsonSchema(schema: z.ZodTypeAny): any {
  if (schema instanceof z.ZodObject) {
    const shape = (schema as any)._def.shape();
    const properties: Record<string, any> = {};
    const required: string[] = [];
    for (const [k, v] of Object.entries(shape) as [string, z.ZodTypeAny][]) {
      properties[k] = toJsonSchema(v);
      if (!(v instanceof z.ZodDefault) && !(v instanceof z.ZodOptional)) required.push(k);
    }
    return { type: "object", properties, ...(required.length ? { required } : {}) };
  }
  if (schema instanceof z.ZodDefault) return toJsonSchema((schema as any)._def.innerType);
  if (schema instanceof z.ZodOptional) return toJsonSchema((schema as any)._def.innerType);
  if (schema instanceof z.ZodString) return { type: "string" };
  if (schema instanceof z.ZodNumber) return { type: "number" };
  if (schema instanceof z.ZodBoolean) return { type: "boolean" };
  if (schema instanceof z.ZodEnum) return { type: "string", enum: (schema as any)._def.values };
  if (schema instanceof z.ZodUnknown) return {};
  if (schema instanceof z.ZodAny) return {};
  return {};
}

export async function handleMcp(env: Env, body: unknown): Promise<JsonRpcResponse | JsonRpcResponse[] | null> {
  if (Array.isArray(body)) {
    const batch = await Promise.all(body.map((r) => handleSingle(env, r as JsonRpcRequest)));
    return batch.filter((x): x is JsonRpcResponse => x !== null);
  }
  return handleSingle(env, body as JsonRpcRequest);
}

async function handleSingle(env: Env, req: JsonRpcRequest): Promise<JsonRpcResponse | null> {
  if (!req || req.jsonrpc !== "2.0" || typeof req.method !== "string") {
    return err(req?.id ?? null, -32600, "invalid JSON-RPC 2.0 request");
  }
  const isNotification = req.id === undefined;

  try {
    switch (req.method) {
      case "initialize":
        return ok(req.id, {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "free-video-maker-mcp", version: "0.1.0" },
        });

      case "notifications/initialized":
      case "initialized":
        return isNotification ? null : ok(req.id, {});

      case "ping":
        return ok(req.id, {});

      case "tools/list":
        return ok(req.id, {
          tools: TOOL_DEFS.map((t) => ({
            name: t.name,
            description: t.description,
            inputSchema: toJsonSchema(t.inputSchema),
          })),
        });

      case "tools/call": {
        const name = req.params?.name;
        const args = req.params?.arguments ?? {};
        if (typeof name !== "string") return err(req.id, -32602, "params.name required");
        const result = await callTool(env, name, args);
        return ok(req.id, result);
      }

      default:
        return err(req.id, -32601, `method not found: ${req.method}`);
    }
  } catch (e) {
    return err(req.id, -32000, e instanceof Error ? e.message : String(e));
  }
}
