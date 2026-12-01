import type { Env } from "./env";

export async function cached<T>(
  env: Env,
  key: string,
  ttlSeconds: number,
  compute: () => Promise<T>
): Promise<T> {
  const hit = await env.CACHE.get(key, "json");
  if (hit !== null) return hit as T;
  const value = await compute();
  await env.CACHE.put(key, JSON.stringify(value), { expirationTtl: ttlSeconds });
  return value;
}

export function key(...parts: (string | number | boolean | undefined)[]): string {
  return parts.map((p) => encodeURIComponent(String(p ?? ""))).join(":");
}
