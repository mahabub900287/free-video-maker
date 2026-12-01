export interface ProviderAttempt {
  provider: string;
  ok: boolean;
  error?: string;
  duration_ms: number;
}

export interface FailoverResult<T> {
  result: T | null;
  attempts: ProviderAttempt[];
  served_by: string | null;
}

export interface ProviderCandidate<T> {
  name: string;
  available: boolean;
  run: () => Promise<T>;
}

export async function failover<T>(
  candidates: ProviderCandidate<T>[]
): Promise<FailoverResult<T>> {
  const attempts: ProviderAttempt[] = [];
  for (const c of candidates) {
    if (!c.available) {
      attempts.push({ provider: c.name, ok: false, error: "unavailable (missing key or disabled)", duration_ms: 0 });
      continue;
    }
    const t0 = Date.now();
    try {
      const value = await c.run();
      const dt = Date.now() - t0;
      attempts.push({ provider: c.name, ok: true, duration_ms: dt });
      return { result: value, attempts, served_by: c.name };
    } catch (e) {
      const dt = Date.now() - t0;
      attempts.push({ provider: c.name, ok: false, error: errMsg(e), duration_ms: dt });
    }
  }
  return { result: null, attempts, served_by: null };
}

function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, init);
  if (!r.ok) throw new Error(`${init?.method ?? "GET"} ${url} → ${r.status} ${r.statusText}`);
  return (await r.json()) as T;
}
